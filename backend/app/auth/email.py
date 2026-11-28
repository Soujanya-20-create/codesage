import logging
import smtplib
from email.message import EmailMessage

from app.config import settings

logger = logging.getLogger("reponexus.email")


def send_email(to: str, subject: str, body: str) -> None:
    # shortcut: console/log email sink when SMTP_HOST is unset in local dev,
    # upgrade to transactional SMTP/API provider before production launch
    if not settings.SMTP_HOST or settings.APP_ENV in ("development", "local", "test"):
        logger.info("DEV EMAIL to=%s subject=%s body=%s", to, subject, body)
        return
    msg = EmailMessage()
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = to
    msg["Subject"] = subject
    msg.set_content(body)
    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
        if settings.SMTP_USE_TLS:
            server.starttls()
        if settings.SMTP_USERNAME:
            server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
        server.send_message(msg)


def send_verification_email(to: str, token: str) -> None:
    url = f"{settings.FRONTEND_URL}/verify-email?token={token}"
    send_email(to, "Verify your RepoNexus email", f"Verify your email address by visiting:\n{url}\n")


def send_password_reset_email(to: str, token: str) -> None:
    url = f"{settings.FRONTEND_URL}/reset-password?token={token}"
    send_email(to, "Reset your RepoNexus password", f"Reset your password (expires in 1 hour):\n{url}\n")
