import ipaddress
import re

VALID_CATEGORIES = (
    "Router",
    "Switch",
    "Server",
    "Workstation",
    "Virtual Machine",
    "Other",
)
VALID_STATUSES = ("Online", "Degraded", "Offline")

HOSTNAME_RE = re.compile(
    r"^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9-]{1,63}$"
)
MAC_RE = re.compile(r"^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$")
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def is_valid_ip_or_host(value: str) -> bool:
    if not isinstance(value, str):
        return False
    trimmed = value.strip()
    if not trimmed or any(c in trimmed for c in (";", "|", "&", "`", "$", " ", "/")):
        return False
    try:
        ipaddress.ip_address(trimmed)
        return True
    except ValueError:
        return bool(HOSTNAME_RE.match(trimmed))


def is_safe_probe_target(target: str, allow_private: bool = True) -> bool:
    """Validate probe target and block link-local cloud metadata addresses (169.254.0.0/16)."""
    if not is_valid_ip_or_host(target):
        return False
    trimmed = target.strip().lower()
    if trimmed in ("localhost", "metadata.google.internal"):
        return False
    try:
        ip_obj = ipaddress.ip_address(trimmed)
        if ip_obj.is_link_local or ip_obj.is_loopback or ip_obj.is_multicast or ip_obj.is_unspecified:
            return False
        if not allow_private and ip_obj.is_private:
            return False
    except ValueError:
        # Hostname validated by HOSTNAME_RE without shell metacharacters
        pass
    return True


def validate_device_payload(payload: dict, partial: bool = False) -> dict[str, str]:
    errors: dict[str, str] = {}
    if not isinstance(payload, dict):
        return {"payload": "JSON object body is required."}

    if not partial or "name" in payload:
        name = str(payload.get("name", "")).strip()
        if len(name) < 3:
            errors["name"] = "Hostname must be at least 3 characters."

    if not partial or "ipAddress" in payload:
        ip_val = str(payload.get("ipAddress", "")).strip()
        if not is_valid_ip_or_host(ip_val):
            errors["ipAddress"] = "Enter a valid IPv4/IPv6 address or FQDN."

    if "macAddress" in payload and str(payload.get("macAddress", "")).strip():
        mac = str(payload["macAddress"]).strip()
        if not MAC_RE.match(mac):
            errors["macAddress"] = "MAC address must follow AA:BB:CC:DD:EE:FF format."

    if not partial or "category" in payload:
        category = payload.get("category", "Router")
        if category not in VALID_CATEGORIES:
            errors["category"] = f"Category must be one of {', '.join(VALID_CATEGORIES)}."

    if not partial or "status" in payload:
        status = payload.get("status", "Online")
        if status not in VALID_STATUSES:
            errors["status"] = f"Status must be one of {', '.join(VALID_STATUSES)}."

    if not partial or "location" in payload:
        if not str(payload.get("location", "")).strip():
            errors["location"] = "Site or rack location is required."

    if not partial or "vendor" in payload:
        if not str(payload.get("vendor", "")).strip():
            errors["vendor"] = "Hardware or cloud vendor is required."

    if not partial:
        snmp_on = bool(payload.get("snmpEnabled", True))
        icmp_on = bool(payload.get("icmpEnabled", True))
        if not snmp_on and not icmp_on:
            errors["protocol"] = "Enable at least one telemetry probe (ICMP or SNMP)."

    return errors


def validate_email(email: str) -> bool:
    return isinstance(email, str) and bool(EMAIL_RE.match(email.strip()))
