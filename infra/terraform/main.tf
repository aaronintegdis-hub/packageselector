locals {
  name_prefix = "${var.project_name}-${var.environment}"
  blue_name   = "${local.name_prefix}-blue"
  green_name  = "${local.name_prefix}-green"
}

resource "aws_s3_bucket" "site_blue" {
  bucket        = local.blue_name
  force_destroy = true
}

resource "aws_s3_bucket" "site_green" {
  bucket        = local.green_name
  force_destroy = true
}

resource "aws_s3_bucket_public_access_block" "site_blue" {
  bucket                  = aws_s3_bucket.site_blue.id
  block_public_acls       = true
  block_public_policy     = false
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_public_access_block" "site_green" {
  bucket                  = aws_s3_bucket.site_green.id
  block_public_acls       = true
  block_public_policy     = false
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_cloudfront_origin_access_identity" "oai" {
  comment = "OAI for ${local.name_prefix}"
}

# Allow CloudFront OAI to read from S3 buckets
resource "aws_s3_bucket_policy" "blue_policy" {
  bucket = aws_s3_bucket.site_blue.id
  policy = data.aws_iam_policy_document.blue.json
}

data "aws_iam_policy_document" "blue" {
  statement {
    principals {
      type        = "AWS"
      identifiers = [aws_cloudfront_origin_access_identity.oai.iam_arn]
    }
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.site_blue.arn}/*"]
  }
}

resource "aws_s3_bucket_policy" "green_policy" {
  bucket = aws_s3_bucket.site_green.id
  policy = data.aws_iam_policy_document.green.json
}

data "aws_iam_policy_document" "green" {
  statement {
    principals {
      type        = "AWS"
      identifiers = [aws_cloudfront_origin_access_identity.oai.iam_arn]
    }
    actions   = ["s3:GetObject"]
    resources = ["${aws_s3_bucket.site_green.arn}/*"]
  }
}

# CloudFront logs bucket (optional)
resource "aws_s3_bucket" "cf_logs" {
  count         = var.enable_cf_logs ? 1 : 0
  bucket        = "${local.name_prefix}-cf-logs"
  force_destroy = true
}

resource "aws_s3_bucket_acl" "cf_logs" {
  count  = var.enable_cf_logs ? 1 : 0
  bucket = aws_s3_bucket.cf_logs[0].id
  acl    = "log-delivery-write"
}

resource "aws_cloudfront_distribution" "cdn" {
  enabled             = true
  default_root_object = "packages2.html"

  origin {
    domain_name = aws_s3_bucket.site_blue.bucket_regional_domain_name
    origin_id   = "s3-blue"
    s3_origin_config {
      origin_access_identity = aws_cloudfront_origin_access_identity.oai.cloudfront_access_identity_path
    }
  }

  origin {
    domain_name = aws_s3_bucket.site_green.bucket_regional_domain_name
    origin_id   = "s3-green"
    s3_origin_config {
      origin_access_identity = aws_cloudfront_origin_access_identity.oai.cloudfront_access_identity_path
    }
  }

  default_cache_behavior {
    allowed_methods  = ["GET", "HEAD"]
    cached_methods   = ["GET", "HEAD"]
    target_origin_id = var.active_color == "blue" ? "s3-blue" : "s3-green"

    forwarded_values {
      query_string = false
      cookies {
        forward = "none"
      }
    }

    viewer_protocol_policy = "redirect-to-https"
    min_ttl                = 0
    default_ttl            = 3600
    max_ttl                = 86400
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    cloudfront_default_certificate = true
  }

  dynamic "logging_config" {
    for_each = var.enable_cf_logs ? [1] : []
    content {
      bucket = aws_s3_bucket.cf_logs[0].bucket_domain_name
      prefix = "cf/"
      include_cookies = false
    }
  }
}

# Basic CloudWatch alarm on elevated 5xx errors
resource "aws_cloudwatch_metric_alarm" "cf_5xx_rate" {
  alarm_name          = "${local.name_prefix}-cf-5xx-rate"
  alarm_description   = "CloudFront 5xx error rate > 1%"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 3
  metric_name         = "5xxErrorRate"
  namespace           = "AWS/CloudFront"
  period              = 60
  statistic           = "Average"
  threshold           = 1
  dimensions = {
    DistributionId = aws_cloudfront_distribution.cdn.id
    Region         = "Global"
  }
}

# Optional SNS topic for on-call alerts
resource "aws_sns_topic" "alerts" {
  name = "${local.name_prefix}-alerts"
}

resource "aws_sns_topic_subscription" "email" {
  for_each  = toset(var.alert_emails)
  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = each.value
}

resource "aws_cloudwatch_metric_alarm" "cf_5xx_alarm" {
  alarm_name          = "${local.name_prefix}-cf-5xx-alarm"
  alarm_description   = "Alarm when CloudFront 5xx error rate > 5% for 5 minutes"
  comparison_operator = "GreaterThanThreshold"
  evaluation_periods  = 5
  threshold           = 5
  metric_name         = "5xxErrorRate"
  namespace           = "AWS/CloudFront"
  statistic           = "Average"
  period              = 60
  alarm_actions       = [aws_sns_topic.alerts.arn]
  dimensions = {
    DistributionId = aws_cloudfront_distribution.cdn.id
    Region         = "Global"
  }
}

# App runtime config in Secrets Manager (placeholder)
resource "aws_secretsmanager_secret" "app_config" {
  name = "${local.name_prefix}/app-config"
}

resource "aws_secretsmanager_secret_version" "app_config" {
  secret_id     = aws_secretsmanager_secret.app_config.id
  secret_string = jsonencode({
    environment = var.environment,
    features    = { showBackendConfigurator = var.environment != "public" },
    observability = {
      enableDebug     = false,
      loggingEndpoint = "",
      errorWebhook    = "",
      otlpExporterUrl = "",
      uptimeCheckUrl  = ""
    }
  })
}
