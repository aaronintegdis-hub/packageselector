import io
import logging
import os
import re
import time
from dataclasses import dataclass
from typing import Optional, Tuple

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

logger = logging.getLogger(__name__)


@dataclass
class S3Config:
    region: Optional[str] = None
    endpoint_url: Optional[str] = None
    max_attempts: int = 3
    backoff_seconds: float = 1.0


class S3Client:
    def __init__(self, config: Optional[S3Config] = None):
        region = (config.region if config else None) or os.getenv("AWS_REGION")
        endpoint_url = (config.endpoint_url if config else None) or os.getenv(
            "AWS_S3_ENDPOINT"
        )
        retries = int(os.getenv("S3_MAX_ATTEMPTS", str((config.max_attempts if config else 3))))
        self.backoff_seconds = float(
            os.getenv("S3_BACKOFF_SECONDS", str((config.backoff_seconds if config else 1.0)))
        )

        session = boto3.session.Session()
        self.client = session.client(
            "s3",
            region_name=region,
            endpoint_url=endpoint_url,
            config=Config(retries={"max_attempts": retries, "mode": "standard"}),
        )

    @staticmethod
    def parse_s3_uri(uri: str) -> Tuple[str, str]:
        # Support s3://bucket/key or bucket/key
        if uri.startswith("s3://"):
            path = uri[5:]
        else:
            path = uri
        # Split bucket and key
        match = re.match(r"([^/]+)/(.+)", path)
        if not match:
            raise ValueError(f"Invalid S3 URI: {uri}")
        bucket, key = match.group(1), match.group(2)
        return bucket, key

    def get_object_bytes(self, *, s3_uri: Optional[str] = None, bucket: Optional[str] = None, key: Optional[str] = None) -> bytes:
        if s3_uri:
            bucket, key = self.parse_s3_uri(s3_uri)
        if not bucket or not key:
            raise ValueError("bucket and key are required")

        attempts = 0
        while True:
            try:
                resp = self.client.get_object(Bucket=bucket, Key=key)
                body = resp["Body"].read()
                return body
            except (ClientError, BotoCoreError) as e:
                attempts += 1
                logger.warning(
                    "s3_get_object_failed",
                    extra={
                        "bucket": bucket,
                        "key": key,
                        "attempts": attempts,
                        "error": str(e),
                    },
                )
                if attempts >= 3:
                    raise
                time.sleep(self.backoff_seconds * attempts)


def read_local(path: str) -> bytes:
    with open(path, "rb") as f:
        return f.read()
