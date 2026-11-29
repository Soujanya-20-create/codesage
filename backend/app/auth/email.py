import logging
import smtplib
import ssl
from email.message import EmailMessage

import httpx

from app.config import settings

logger = logging.getLogger("reponexus.email")


class EmailDeliveryError(Exception):
    """Email transport is unavailable; do not expose provider details to clients."""


def send_email(to: str, subject: str, body: str) -> None:
    if settings.RESEND_API_KEY:
        try:
            response = httpx.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
                json={"from": settings.SMTP_FROM_EMAIL, "to": [to], "subject": subject, "text": body},
                timeout=10,
            )
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise EmailDeliveryError("Email delivery failed") from exc
        return
    if settings.APP_ENV in ("development", "local", "test") and not settings.SMTP_HOST:
        logger.info("DEV EMAIL to=%s subject=%s body=%s", to, subject, body)
        return
    if not settings.SMTP_HOST:
        raise EmailDeliveryError("Email delivery is not configured")
    msg = EmailMessage()
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    try:
        smtp_class = smtplib.SMTP_SSL if settings.SMTP_USE_SSL else smtplib.SMTP
        with smtp_class(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            if settings.SMTP_USE_TLS and not settings.SMTP_USE_SSL:
                server.starttls(context=ssl.create_default_context())
            if settings.SMTP_USERNAME:
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.send_message(msg)
    except (OSError, smtplib.SMTPException) as exc:
        raise EmailDeliveryError("Email delivery failed") from exc


def send_verification_email(to: str, token: str) -> None:
    url = f"{settings.FRONTEND_URL}/verify-email?token={token}"
    send_email(to, "Verify your RepoNexus email", f"Verify your email address by visiting:\n{url}\n")


def send_password_reset_email(to: str, token: str) -> None:
    url = f"{settings.FRONTEND_URL}/reset-password?token={token}"
    send_email(to, "Reset your RepoNexus password", f"Reset your password (expires in 1 hour):\n{url}\n")
