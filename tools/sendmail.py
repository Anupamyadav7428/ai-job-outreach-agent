from django.conf import settings
from django.core.mail import EmailMessage


class EmailDeliveryNotConfigured(Exception):
    """Raised when the app is using Django's non-delivering console backend."""


def send_email(to, subject, body, reply_to=None, attachment=None):
    """
    Send a plain-text email through the configured Django email backend.
    
    Args:
        to (str): Recipient email address.
        subject (str): Subject of the email.
        body (str): Plain-text body of the email.
        reply_to (str, optional): Address to receive replies.
        attachment (dict, optional): File attachment with filename, content, and mime_type.
    
    Returns:
        int: Number of messages accepted by the configured backend.
    """
    if settings.EMAIL_BACKEND == "django.core.mail.backends.console.EmailBackend":
        raise EmailDeliveryNotConfigured(
            "Email delivery is not configured. Set SMTP credentials in the backend environment."
        )

    message = EmailMessage(
        subject=subject,
        body=body,
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[to],
        reply_to=[reply_to] if reply_to else None,
    )
    if attachment:
        message.attach(
            attachment["filename"],
            attachment["content"],
            attachment["mime_type"],
        )
    sent_count = message.send(fail_silently=False)
    if sent_count != 1:
        raise RuntimeError("The email backend did not confirm delivery.")
    return sent_count




