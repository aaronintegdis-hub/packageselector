variable "project_name" {
  description = "Project name used for resource naming"
  type        = string
  default     = "integrity-package-ui"
}

variable "environment" {
  description = "Deployment environment (dev|staging|prod)"
  type        = string
  default     = "dev"
}

variable "region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "active_color" {
  description = "Active color for blue/green (blue|green)"
  type        = string
  default     = "blue"
  validation {
    condition     = contains(["blue", "green"], var.active_color)
    error_message = "active_color must be 'blue' or 'green'"
  }
}

variable "enable_cf_logs" {
  description = "Enable CloudFront access logs to S3"
  type        = bool
  default     = true
}

variable "alert_emails" {
  description = "List of emails to subscribe to alerts (optional)"
  type        = list(string)
  default     = []
}
