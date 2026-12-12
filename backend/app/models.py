import uuid
from datetime import datetime, timezone
from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def gen_uuid() -> str:
    return str(uuid.uuid4())


class Role(db.Model):
    __tablename__ = "roles"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(64), unique=True, nullable=False, index=True)
    description = db.Column(db.String(255), nullable=False, default="")
    permissions = db.Column(db.Text, nullable=False, default="")
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)

    users = db.relationship("User", back_populates="role_rel")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "permissions": [p for p in self.permissions.split(",") if p],
        }


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(64), nullable=False, default="Network Administrator")
    role_id = db.Column(
        db.String(36), db.ForeignKey("roles.id", ondelete="SET NULL"), nullable=True
    )
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    last_login_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    role_rel = db.relationship("Role", back_populates="users")
    acknowledged_alerts = db.relationship("Alert", back_populates="acknowledged_user")
    audit_logs = db.relationship("AuditLog", back_populates="user")
    incidents = db.relationship("Incident", back_populates="assignee")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role": self.role,
            "roleId": self.role_id,
            "isActive": self.is_active,
            "lastLoginAt": self.last_login_at.isoformat() if self.last_login_at else None,
            "createdAt": self.created_at.isoformat() if self.created_at else None,
        }


class Device(db.Model):
    __tablename__ = "devices"
    __table_args__ = (
        db.CheckConstraint("latency_ms >= 0", name="ck_devices_latency_nonneg"),
        db.CheckConstraint(
            "packet_loss_pct >= 0 AND packet_loss_pct <= 100",
            name="ck_devices_packet_loss_range",
        ),
        db.CheckConstraint(
            "uptime_pct >= 0 AND uptime_pct <= 100",
            name="ck_devices_uptime_range",
        ),
    )

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    name = db.Column(db.String(128), nullable=False, index=True)
    ip_address = db.Column(db.String(64), nullable=False, index=True)
    mac_address = db.Column(db.String(32), nullable=False, default="")
    category = db.Column(db.String(48), nullable=False, default="Router", index=True)
    status = db.Column(db.String(32), nullable=False, default="Online", index=True)
    location = db.Column(db.String(160), nullable=False, default="")
    vendor = db.Column(db.String(120), nullable=False, default="")
    os_version = db.Column(db.String(120), nullable=False, default="")
    latency_ms = db.Column(db.Float, nullable=False, default=0.0)
    packet_loss_pct = db.Column(db.Float, nullable=False, default=0.0)
    uptime_pct = db.Column(db.Float, nullable=False, default=100.0)
    cpu_pct = db.Column(db.Float, nullable=False, default=0.0)
    memory_pct = db.Column(db.Float, nullable=False, default=0.0)
    bandwidth_mbps = db.Column(db.Float, nullable=False, default=0.0)
    snmp_enabled = db.Column(db.Boolean, nullable=False, default=True)
    icmp_enabled = db.Column(db.Boolean, nullable=False, default=True)
    last_checked_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    metrics = db.relationship(
        "NetworkMetric", back_populates="device", cascade="all, delete-orphan"
    )
    monitoring_history = db.relationship(
        "MonitoringHistory", back_populates="device", cascade="all, delete-orphan"
    )
    alerts = db.relationship("Alert", back_populates="device")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "ipAddress": self.ip_address,
            "macAddress": self.mac_address,
            "category": self.category,
            "status": self.status,
            "location": self.location,
            "vendor": self.vendor,
            "osVersion": self.os_version,
            "latencyMs": round(self.latency_ms, 2),
            "packetLossPct": round(self.packet_loss_pct, 2),
            "uptimePct": round(self.uptime_pct, 2),
            "cpuPct": round(self.cpu_pct, 1),
            "memoryPct": round(self.memory_pct, 1),
            "bandwidthMbps": round(self.bandwidth_mbps, 1),
            "snmpEnabled": self.snmp_enabled,
            "icmpEnabled": self.icmp_enabled,
            "lastCheckedAt": self.last_checked_at.isoformat(),
        }


class NetworkMetric(db.Model):
    __tablename__ = "network_metrics"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    device_id = db.Column(
        db.String(36), db.ForeignKey("devices.id", ondelete="CASCADE"), nullable=False, index=True
    )
    latency_ms = db.Column(db.Float, nullable=False, default=0.0)
    packet_loss_pct = db.Column(db.Float, nullable=False, default=0.0)
    upload_mbps = db.Column(db.Float, nullable=False, default=0.0)
    download_mbps = db.Column(db.Float, nullable=False, default=0.0)
    availability_pct = db.Column(db.Float, nullable=False, default=100.0)
    cpu_pct = db.Column(db.Float, nullable=False, default=0.0)
    memory_pct = db.Column(db.Float, nullable=False, default=0.0)
    data_source = db.Column(db.String(24), nullable=False, default="demo")
    recorded_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now, index=True)

    device = db.relationship("Device", back_populates="metrics")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "deviceId": self.device_id,
            "timestamp": self.recorded_at.strftime("%H:%M"),
            "recordedAt": self.recorded_at.isoformat(),
            "latencyMs": round(self.latency_ms, 2),
            "packetLossPct": round(self.packet_loss_pct, 2),
            "uploadMbps": round(self.upload_mbps, 1),
            "downloadMbps": round(self.download_mbps, 1),
            "availabilityPct": round(self.availability_pct, 2),
            "cpuPct": round(self.cpu_pct, 1),
            "memoryPct": round(self.memory_pct, 1),
            "dataSource": self.data_source,
        }


class MonitoringHistory(db.Model):
    __tablename__ = "monitoring_history"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    device_id = db.Column(
        db.String(36), db.ForeignKey("devices.id", ondelete="CASCADE"), nullable=False, index=True
    )
    probe_type = db.Column(db.String(32), nullable=False, default="icmp")
    reachable = db.Column(db.Boolean, nullable=False, default=True)
    status = db.Column(db.String(32), nullable=False, default="Online")
    latency_ms = db.Column(db.Float, nullable=False, default=0.0)
    packet_loss_pct = db.Column(db.Float, nullable=False, default=0.0)
    data_source = db.Column(db.String(24), nullable=False, default="actual")
    details = db.Column(db.String(255), nullable=False, default="")
    checked_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now, index=True)

    device = db.relationship("Device", back_populates="monitoring_history")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "deviceId": self.device_id,
            "probeType": self.probe_type,
            "reachable": self.reachable,
            "status": self.status,
            "latencyMs": round(self.latency_ms, 2),
            "packetLossPct": round(self.packet_loss_pct, 2),
            "dataSource": self.data_source,
            "details": self.details,
            "checkedAt": self.checked_at.isoformat(),
        }


class CloudMetric(db.Model):
    __tablename__ = "cloud_metrics"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    instance_id = db.Column(db.String(64), nullable=False, index=True)
    instance_name = db.Column(db.String(128), nullable=False)
    instance_type = db.Column(db.String(48), nullable=False)
    region = db.Column(db.String(32), nullable=False)
    availability_zone = db.Column(db.String(48), nullable=False)
    state = db.Column(db.String(32), nullable=False, default="running")
    private_ip = db.Column(db.String(64), nullable=False)
    cpu_pct = db.Column(db.Float, nullable=False, default=0.0)
    memory_pct = db.Column(db.Float, nullable=False, default=0.0)
    storage_used_gb = db.Column(db.Float, nullable=False, default=0.0)
    storage_total_gb = db.Column(db.Float, nullable=False, default=100.0)
    network_in_mbps = db.Column(db.Float, nullable=False, default=0.0)
    network_out_mbps = db.Column(db.Float, nullable=False, default=0.0)
    uptime_hours = db.Column(db.Integer, nullable=False, default=0)
    data_source = db.Column(db.String(24), nullable=False, default="demo")
    recorded_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now, index=True)

    def to_dict(self) -> dict:
        return {
            "id": str(self.id),
            "instanceId": self.instance_id,
            "name": self.instance_name,
            "instanceType": self.instance_type,
            "region": self.region,
            "availabilityZone": self.availability_zone,
            "state": self.state,
            "privateIp": self.private_ip,
            "cpuPct": round(self.cpu_pct, 1),
            "memoryPct": round(self.memory_pct, 1),
            "storageUsedGb": round(self.storage_used_gb, 1),
            "storageTotalGb": round(self.storage_total_gb, 1),
            "networkInMbps": round(self.network_in_mbps, 1),
            "networkOutMbps": round(self.network_out_mbps, 1),
            "uptimeHours": self.uptime_hours,
            "dataSource": self.data_source,
        }


class Alert(db.Model):
    __tablename__ = "alerts"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False, default="")
    severity = db.Column(db.String(24), nullable=False, default="Warning", index=True)
    category = db.Column(db.String(48), nullable=False, default="Latency")
    device_id = db.Column(
        db.String(36), db.ForeignKey("devices.id", ondelete="SET NULL"), nullable=True, index=True
    )
    device_name = db.Column(db.String(128), nullable=False)
    metric_value = db.Column(db.String(64), nullable=False, default="")
    threshold_value = db.Column(db.String(64), nullable=False, default="")
    status = db.Column(db.String(32), nullable=False, default="Open", index=True)
    acknowledged_by_id = db.Column(
        db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    acknowledged_by = db.Column(db.String(120), nullable=True)
    acknowledged_at = db.Column(db.DateTime(timezone=True), nullable=True)
    resolved_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now, index=True)

    device = db.relationship("Device", back_populates="alerts")
    acknowledged_user = db.relationship("User", back_populates="acknowledged_alerts")
    incidents = db.relationship(
        "Incident", back_populates="alert", cascade="all, delete-orphan"
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "severity": self.severity,
            "category": self.category,
            "deviceId": self.device_id or "",
            "deviceName": self.device_name,
            "metricValue": self.metric_value,
            "thresholdValue": self.threshold_value,
            "status": self.status,
            "acknowledgedBy": self.acknowledged_by,
            "acknowledgedAt": self.acknowledged_at.isoformat() if self.acknowledged_at else None,
            "resolvedAt": self.resolved_at.isoformat() if self.resolved_at else None,
            "createdAt": self.created_at.isoformat(),
        }


class Incident(db.Model):
    __tablename__ = "incidents"

    id = db.Column(db.String(36), primary_key=True, default=gen_uuid)
    alert_id = db.Column(
        db.String(36), db.ForeignKey("alerts.id", ondelete="CASCADE"), nullable=False, index=True
    )
    summary = db.Column(db.Text, nullable=False)
    root_cause = db.Column(db.Text, nullable=True)
    assigned_to_id = db.Column(
        db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    status = db.Column(db.String(32), nullable=False, default="Investigating", index=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now)
    resolved_at = db.Column(db.DateTime(timezone=True), nullable=True)

    alert = db.relationship("Alert", back_populates="incidents")
    assignee = db.relationship("User", back_populates="incidents")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "alertId": self.alert_id,
            "alertTitle": self.alert.title if self.alert else "",
            "deviceName": self.alert.device_name if self.alert else "",
            "severity": self.alert.severity if self.alert else "Warning",
            "summary": self.summary,
            "rootCause": self.root_cause or "",
            "assignedToId": self.assigned_to_id,
            "assignedTo": self.assignee.name if self.assignee else None,
            "status": self.status,
            "createdAt": self.created_at.isoformat(),
            "resolvedAt": self.resolved_at.isoformat() if self.resolved_at else None,
        }


class AuditLog(db.Model):
    __tablename__ = "audit_logs"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(
        db.String(36), db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    actor = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(64), nullable=False, default="Network Administrator")
    action = db.Column(db.String(200), nullable=False)
    target = db.Column(db.String(160), nullable=False)
    source_ip = db.Column(db.String(64), nullable=False, default="127.0.0.1")
    outcome = db.Column(db.String(32), nullable=False, default="Success")
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utc_now, index=True)

    user = db.relationship("User", back_populates="audit_logs")

    def to_dict(self) -> dict:
        return {
            "id": str(self.id),
            "actor": self.actor,
            "role": self.role,
            "action": self.action,
            "target": self.target,
            "sourceIp": self.source_ip,
            "outcome": self.outcome,
            "timestamp": self.created_at.isoformat(),
        }


class SystemSetting(db.Model):
    __tablename__ = "system_settings"

    id = db.Column(db.Integer, primary_key=True, default=1)
    monitoring_interval_sec = db.Column(db.Integer, nullable=False, default=5)
    latency_warning_ms = db.Column(db.Integer, nullable=False, default=45)
    latency_critical_ms = db.Column(db.Integer, nullable=False, default=100)
    packet_loss_warning_pct = db.Column(db.Float, nullable=False, default=1.0)
    packet_loss_critical_pct = db.Column(db.Float, nullable=False, default=5.0)
    bandwidth_warning_pct = db.Column(db.Integer, nullable=False, default=80)
    cloud_cpu_critical_pct = db.Column(db.Integer, nullable=False, default=85)
    email_alerts_enabled = db.Column(db.Boolean, nullable=False, default=True)
    slack_webhook_enabled = db.Column(db.Boolean, nullable=False, default=True)
    digest_frequency = db.Column(db.String(32), nullable=False, default="Realtime")
    aws_region = db.Column(db.String(32), nullable=False, default="us-east-1")
    cloudwatch_namespace = db.Column(
        db.String(120), nullable=False, default="CloudNet/Infrastructure"
    )
    s3_telemetry_bucket = db.Column(
        db.String(128), nullable=False, default="cloudnet-telemetry-archive-prod"
    )
    iam_role_arn = db.Column(
        db.String(160), nullable=False, default="arn:aws:iam::role/CloudNetReadOnlyMonitor"
    )
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    def to_dict(self) -> dict:
        return {
            "monitoringIntervalSec": self.monitoring_interval_sec,
            "latencyWarningMs": self.latency_warning_ms,
            "latencyCriticalMs": self.latency_critical_ms,
            "packetLossWarningPct": self.packet_loss_warning_pct,
            "packetLossCriticalPct": self.packet_loss_critical_pct,
            "bandwidthWarningPct": self.bandwidth_warning_pct,
            "cloudCpuCriticalPct": self.cloud_cpu_critical_pct,
            "emailAlertsEnabled": self.email_alerts_enabled,
            "slackWebhookEnabled": self.slack_webhook_enabled,
            "digestFrequency": self.digest_frequency,
            "awsRegion": self.aws_region,
            "cloudWatchNamespace": self.cloudwatch_namespace,
            "s3TelemetryBucket": self.s3_telemetry_bucket,
            "iamRoleArn": self.iam_role_arn,
        }
