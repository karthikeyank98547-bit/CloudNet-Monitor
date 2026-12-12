from marshmallow import Schema, ValidationError, fields, validate, validates, validates_schema
from .validators import MAC_RE, VALID_CATEGORIES, VALID_STATUSES, is_valid_ip_or_host


class UserRegisterSchema(Schema):
    name = fields.String(required=True, validate=validate.Length(min=2, max=120))
    email = fields.Email(required=True)
    password = fields.String(required=True, validate=validate.Length(min=8, max=128))
    role = fields.String(
        load_default="SOC Analyst",
        validate=validate.OneOf(["SOC Analyst", "Viewer", "Cloud Architect"]),
    )


class UserLoginSchema(Schema):
    email = fields.Email(required=True)
    password = fields.String(required=True, validate=validate.Length(min=1, max=128))


class UserProfileUpdateSchema(Schema):
    name = fields.String(validate=validate.Length(min=2, max=120))
    currentPassword = fields.String(validate=validate.Length(min=1, max=128))
    newPassword = fields.String(validate=validate.Length(min=8, max=128))

    @validates_schema
    def validate_password_change(self, data: dict, **kwargs):
        if "newPassword" in data and "currentPassword" not in data:
            raise ValidationError(
                {"currentPassword": ["Current password is required to set a new password."]}
            )


class DeviceCreateSchema(Schema):
    name = fields.String(required=True, validate=validate.Length(min=3, max=128))
    ipAddress = fields.String(required=True)
    macAddress = fields.String(load_default="")
    category = fields.String(
        load_default="Router", validate=validate.OneOf(VALID_CATEGORIES)
    )
    status = fields.String(
        load_default="Online", validate=validate.OneOf(VALID_STATUSES)
    )
    location = fields.String(required=True, validate=validate.Length(min=1, max=160))
    vendor = fields.String(required=True, validate=validate.Length(min=1, max=120))
    osVersion = fields.String(load_default="Linux")
    snmpEnabled = fields.Boolean(load_default=True)
    icmpEnabled = fields.Boolean(load_default=True)

    @validates("ipAddress")
    def validate_ip(self, value: str):
        if not is_valid_ip_or_host(value):
            raise ValidationError("Enter a valid IPv4/IPv6 address or FQDN.")

    @validates("macAddress")
    def validate_mac(self, value: str):
        if value and value.strip() and not MAC_RE.match(value.strip()):
            raise ValidationError("MAC address must follow AA:BB:CC:DD:EE:FF format.")

    @validates_schema
    def validate_probe_enabled(self, data: dict, **kwargs):
        if not data.get("snmpEnabled", True) and not data.get("icmpEnabled", True):
            raise ValidationError(
                {"protocol": ["Enable at least one telemetry probe (ICMP or SNMP)."]}
            )


class DeviceUpdateSchema(Schema):
    name = fields.String(validate=validate.Length(min=3, max=128))
    ipAddress = fields.String()
    macAddress = fields.String()
    category = fields.String(validate=validate.OneOf(VALID_CATEGORIES))
    status = fields.String(validate=validate.OneOf(VALID_STATUSES))
    location = fields.String(validate=validate.Length(min=1, max=160))
    vendor = fields.String(validate=validate.Length(min=1, max=120))
    osVersion = fields.String(validate=validate.Length(min=1, max=120))
    snmpEnabled = fields.Boolean()
    icmpEnabled = fields.Boolean()

    @validates("ipAddress")
    def validate_ip(self, value: str):
        if not is_valid_ip_or_host(value):
            raise ValidationError("Enter a valid IPv4/IPv6 address or FQDN.")

    @validates("macAddress")
    def validate_mac(self, value: str):
        if value and value.strip() and not MAC_RE.match(value.strip()):
            raise ValidationError("MAC address must follow AA:BB:CC:DD:EE:FF format.")


class AlertCreateSchema(Schema):
    title = fields.String(required=True, validate=validate.Length(min=3, max=200))
    description = fields.String(load_default="")
    severity = fields.String(
        load_default="Warning", validate=validate.OneOf(["Critical", "Warning", "Info"])
    )
    category = fields.String(
        load_default="Latency",
        validate=validate.OneOf(
            ["Downtime", "Latency", "Packet Loss", "Cloud Threshold", "Security"]
        ),
    )
    deviceId = fields.String(allow_none=True, load_default=None)
    deviceName = fields.String(required=True, validate=validate.Length(min=2, max=128))
    metricValue = fields.String(load_default="")
    thresholdValue = fields.String(load_default="")


class IncidentCreateSchema(Schema):
    alertId = fields.String(required=True)
    summary = fields.String(required=True, validate=validate.Length(min=3, max=2000))
    rootCause = fields.String(load_default="")
    status = fields.String(
        load_default="Investigating",
        validate=validate.OneOf(["Investigating", "Mitigated", "Resolved"]),
    )


class IncidentUpdateSchema(Schema):
    summary = fields.String(validate=validate.Length(min=3, max=2000))
    rootCause = fields.String(validate=validate.Length(max=2000))
    status = fields.String(
        validate=validate.OneOf(["Investigating", "Mitigated", "Resolved"])
    )


class SettingsUpdateSchema(Schema):
    monitoringIntervalSec = fields.Integer(validate=validate.OneOf([2, 5, 10, 30, 60]))
    latencyWarningMs = fields.Integer(validate=validate.Range(min=5, max=2000))
    latencyCriticalMs = fields.Integer(validate=validate.Range(min=10, max=5000))
    packetLossWarningPct = fields.Float(validate=validate.Range(min=0.1, max=100.0))
    packetLossCriticalPct = fields.Float(validate=validate.Range(min=0.5, max=100.0))
    bandwidthWarningPct = fields.Integer(validate=validate.Range(min=10, max=100))
    cloudCpuCriticalPct = fields.Integer(validate=validate.Range(min=10, max=100))
    emailAlertsEnabled = fields.Boolean()
    slackWebhookEnabled = fields.Boolean()
    digestFrequency = fields.String(
        validate=validate.OneOf(["Realtime", "Hourly", "Daily"])
    )
    awsRegion = fields.String(validate=validate.Length(min=2, max=32))
    s3TelemetryBucket = fields.String(validate=validate.Length(min=3, max=128))
