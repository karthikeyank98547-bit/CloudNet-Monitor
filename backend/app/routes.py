import csv
import io
import logging
from datetime import datetime, timedelta, timezone
from flask import Blueprint, Response, current_app, g, jsonify, request
from marshmallow import ValidationError
from sqlalchemy import text
from .auth import (
    get_current_user,
    hash_password,
    issue_access_token,
    require_auth,
    require_roles,
    verify_password,
)
from .models import (
    Alert,
    AuditLog,
    CloudMetric,
    Device,
    Incident,
    MonitoringHistory,
    NetworkMetric,
    Role,
    SystemSetting,
    User,
    db,
)
from .monitoring.cloud_collector import collect_aws_cloud_status
from .monitoring.icmp_probe import probe_host_reachability
from .monitoring.snmp_probe import query_snmp_sys_uptime
from .monitoring.system_metrics import collect_host_metrics
from .monitoring.worker import execute_poll_cycle
from .schemas import (
    AlertCreateSchema,
    DeviceCreateSchema,
    DeviceUpdateSchema,
    IncidentCreateSchema,
    IncidentUpdateSchema,
    SettingsUpdateSchema,
    UserLoginSchema,
    UserProfileUpdateSchema,
    UserRegisterSchema,
)
from .validators import validate_email

logger = logging.getLogger("cloudnet.api")
api_bp = Blueprint("api", __name__, url_prefix="/api")


def _load_schema(schema_cls):
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return None, (jsonify({"error": "JSON object body is required."}), 400)
    try:
        return schema_cls().load(body), None
    except ValidationError as err:
        first_msg = next(iter(err.messages.values()))
        msg_text = first_msg[0] if isinstance(first_msg, list) else str(first_msg)
        return None, (jsonify({"error": msg_text, "errors": err.messages}), 400)


def _record_audit(action: str, target: str, outcome: str = "Success") -> None:
    user = getattr(g, "current_user", None) or get_current_user()
    entry = AuditLog(
        user_id=user.id if user else None,
        actor=user.name if user else "Anonymous",
        role=user.role if user else "Unauthenticated",
        action=action,
        target=target,
        source_ip=request.remote_addr or "127.0.0.1",
        outcome=outcome,
    )
    db.session.add(entry)


@api_bp.get("/health")
def health_check():
    db_status = "connected"
    try:
        db.session.execute(text("SELECT 1"))
    except Exception as exc:
        logger.error("Health check DB error: %s", exc)
        db_status = "error"

    return jsonify(
        {
            "status": "ok" if db_status == "connected" else "degraded",
            "database": db_status,
            "version": "1.1.0",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    ), (200 if db_status == "connected" else 503)


@api_bp.get("/docs")
def api_documentation():
    """Return structured OpenAPI-style JSON catalog of available REST endpoints."""
    return jsonify(
        {
            "service": "CloudNet Monitor REST API",
            "version": "1.1.0",
            "authentication": "Bearer JWT (Flask-JWT-Extended)",
            "endpoints": [
                {"method": "GET", "path": "/api/health", "auth": False},
                {"method": "GET", "path": "/api/docs", "auth": False},
                {"method": "GET", "path": "/api/auth/setup-status", "auth": False},
                {"method": "POST", "path": "/api/auth/setup-admin", "auth": False},
                {"method": "POST", "path": "/api/auth/register", "auth": False},
                {"method": "POST", "path": "/api/auth/login", "auth": False},
                {"method": "GET", "path": "/api/auth/me", "auth": True},
                {"method": "PUT", "path": "/api/auth/profile", "auth": True},
                {"method": "POST", "path": "/api/auth/logout", "auth": True},
                {"method": "GET", "path": "/api/roles", "auth": True},
                {"method": "GET", "path": "/api/devices", "auth": False},
                {"method": "POST", "path": "/api/devices", "auth": True},
                {"method": "GET", "path": "/api/devices/<id>", "auth": False},
                {"method": "PUT", "path": "/api/devices/<id>", "auth": True},
                {"method": "DELETE", "path": "/api/devices/<id>", "auth": True},
                {"method": "GET", "path": "/api/devices/<id>/health", "auth": False},
                {"method": "GET", "path": "/api/metrics", "auth": False},
                {"method": "GET", "path": "/api/monitoring/live", "auth": False},
                {"method": "GET", "path": "/api/monitoring/history", "auth": False},
                {"method": "POST", "path": "/api/monitoring/poll", "auth": True},
                {"method": "GET", "path": "/api/alerts", "auth": False},
                {"method": "POST", "path": "/api/alerts", "auth": True},
                {"method": "PATCH", "path": "/api/alerts/<id>/acknowledge", "auth": True},
                {"method": "PATCH", "path": "/api/alerts/<id>/resolve", "auth": True},
                {"method": "GET", "path": "/api/incidents", "auth": False},
                {"method": "POST", "path": "/api/incidents", "auth": True},
                {"method": "PATCH", "path": "/api/incidents/<id>", "auth": True},
                {"method": "GET", "path": "/api/analytics/summary", "auth": False},
                {"method": "GET", "path": "/api/reports/export", "auth": True},
                {"method": "GET", "path": "/api/cloud/status", "auth": False},
                {"method": "GET", "path": "/api/settings", "auth": False},
                {"method": "PUT", "path": "/api/settings", "auth": True},
                {"method": "GET", "path": "/api/security/audit-logs", "auth": True},
            ],
        }
    )


# -------------------- Authentication, Registration & Profile --------------------

@api_bp.get("/auth/setup-status")
def auth_setup_status():
    return jsonify({"needsSetup": User.query.count() == 0})


@api_bp.post("/auth/setup-admin")
def auth_setup_admin():
    if User.query.count() > 0:
        return jsonify({"error": "Administrator account is already initialized."}), 409

    body = request.get_json(silent=True) or {}
    email = str(body.get("email", "")).strip().lower()
    name = str(body.get("name", "Network Administrator")).strip() or "Network Administrator"
    password = str(body.get("password", ""))

    if not validate_email(email):
        return jsonify({"error": "Valid administrator email is required."}), 400
    if len(password) < 8:
        return jsonify({"error": "Password must be at least 8 characters."}), 400

    admin_role = Role.query.filter_by(name="Network Administrator").first()
    admin = User(
        name=name,
        email=email,
        password_hash=hash_password(password),
        role="Network Administrator",
        role_id=admin_role.id if admin_role else None,
        last_login_at=datetime.now(timezone.utc),
    )
    db.session.add(admin)
    db.session.flush()
    _record_audit("Initialized first-run administrator account", email)
    db.session.commit()

    token = issue_access_token(admin)
    return jsonify({"token": token, "user": admin.to_dict()}), 201


@api_bp.post("/auth/register")
def auth_register():
    data, err_resp = _load_schema(UserRegisterSchema)
    if err_resp:
        return err_resp

    email = data["email"].strip().lower()
    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with that email already exists."}), 409

    role_name = data.get("role", "SOC Analyst")
    role_obj = Role.query.filter_by(name=role_name).first()

    user = User(
        name=data["name"].strip(),
        email=email,
        password_hash=hash_password(data["password"]),
        role=role_name,
        role_id=role_obj.id if role_obj else None,
        last_login_at=datetime.now(timezone.utc),
    )
    db.session.add(user)
    db.session.flush()
    _record_audit("Registered new console operator account", email)
    db.session.commit()

    token = issue_access_token(user)
    return jsonify({"token": token, "user": user.to_dict()}), 201


@api_bp.post("/auth/login")
def auth_login():
    data, err_resp = _load_schema(UserLoginSchema)
    if err_resp:
        return err_resp

    email = data["email"].strip().lower()
    password = data["password"]

    user = User.query.filter_by(email=email).first()
    if not user or not user.is_active or not verify_password(user.password_hash, password):
        _record_audit("Failed login attempt", email, outcome="Blocked")
        db.session.commit()
        return jsonify({"error": "Invalid email or password."}), 401

    user.last_login_at = datetime.now(timezone.utc)
    g.current_user = user
    _record_audit("Administrator authenticated", user.email)
    db.session.commit()

    token = issue_access_token(user)
    return jsonify({"token": token, "user": user.to_dict()})


@api_bp.get("/auth/me")
@require_auth
def auth_me():
    return jsonify({"user": g.current_user.to_dict()})


@api_bp.put("/auth/profile")
@require_auth
def update_profile():
    data, err_resp = _load_schema(UserProfileUpdateSchema)
    if err_resp:
        return err_resp

    user: User = g.current_user
    if "name" in data:
        user.name = data["name"].strip()

    if "newPassword" in data:
        if not verify_password(user.password_hash, data["currentPassword"]):
            return jsonify({"error": "Current password is incorrect."}), 400
        user.password_hash = hash_password(data["newPassword"])

    _record_audit("Updated user profile settings", user.email)
    db.session.commit()
    return jsonify({"user": user.to_dict()})


@api_bp.post("/auth/logout")
@require_auth
def auth_logout():
    _record_audit("Signed out of console", g.current_user.email)
    db.session.commit()
    return jsonify({"loggedOut": True})


@api_bp.get("/roles")
@require_auth
def list_roles():
    roles = Role.query.order_by(Role.name.asc()).all()
    return jsonify([r.to_dict() for r in roles])


# -------------------- Devices CRUD & Health --------------------

@api_bp.get("/devices")
def list_devices():
    devices = Device.query.order_by(Device.name.asc()).all()
    return jsonify([d.to_dict() for d in devices])


@api_bp.get("/devices/<device_id>")
def get_device(device_id: str):
    device = Device.query.get_or_404(device_id)
    return jsonify(device.to_dict())


@api_bp.post("/devices")
@require_roles("Network Administrator", "Cloud Architect")
def create_device():
    data, err_resp = _load_schema(DeviceCreateSchema)
    if err_resp:
        return err_resp

    status = data.get("status", "Online")
    device = Device(
        name=data["name"].strip(),
        ip_address=data["ipAddress"].strip(),
        mac_address=data.get("macAddress", "").strip(),
        category=data.get("category", "Router"),
        status=status,
        location=data["location"].strip(),
        vendor=data["vendor"].strip(),
        os_version=data.get("osVersion", "Linux").strip() or "Linux",
        snmp_enabled=bool(data.get("snmpEnabled", True)),
        icmp_enabled=bool(data.get("icmpEnabled", True)),
        latency_ms=0.0 if status == "Offline" else 10.0,
        packet_loss_pct=100.0 if status == "Offline" else 0.0,
        uptime_pct=95.0 if status == "Offline" else 99.9,
        bandwidth_mbps=0.0 if status == "Offline" else 1000.0,
    )
    db.session.add(device)
    db.session.flush()
    _record_audit(f"Added device {device.name}", device.ip_address)
    db.session.commit()
    return jsonify(device.to_dict()), 201


@api_bp.put("/devices/<device_id>")
@require_roles("Network Administrator", "Cloud Architect")
def update_device(device_id: str):
    device = Device.query.get_or_404(device_id)
    data, err_resp = _load_schema(DeviceUpdateSchema)
    if err_resp:
        return err_resp

    field_map = {
        "name": "name",
        "ipAddress": "ip_address",
        "macAddress": "mac_address",
        "category": "category",
        "status": "status",
        "location": "location",
        "vendor": "vendor",
        "osVersion": "os_version",
        "snmpEnabled": "snmp_enabled",
        "icmpEnabled": "icmp_enabled",
    }
    for key, attr in field_map.items():
        if key in data:
            val = data[key]
            setattr(device, attr, val.strip() if isinstance(val, str) else val)

    device.last_checked_at = datetime.now(timezone.utc)
    _record_audit(f"Updated device {device.name}", device.ip_address)
    db.session.commit()
    return jsonify(device.to_dict())


@api_bp.delete("/devices/<device_id>")
@require_roles("Network Administrator", "Cloud Architect")
def delete_device(device_id: str):
    device = Device.query.get_or_404(device_id)
    name = device.name
    ip_addr = device.ip_address
    db.session.delete(device)
    _record_audit(f"Removed device {name}", ip_addr)
    db.session.commit()
    return jsonify({"deleted": True, "id": device_id})


@api_bp.get("/devices/<device_id>/health")
def get_device_health(device_id: str):
    device = Device.query.get_or_404(device_id)
    allow_private = current_app.config["ALLOW_PRIVATE_NETWORK_PROBES"]
    timeout_sec = current_app.config["PROBE_TIMEOUT_SEC"]

    live_probe = None
    snmp_probe = None
    if request.args.get("probe") == "true" and current_app.config["ENABLE_ACTIVE_PROBES"]:
        if device.icmp_enabled:
            live_probe = probe_host_reachability(
                device.ip_address, timeout_sec=timeout_sec, allow_private=allow_private
            )
        if device.snmp_enabled:
            snmp_probe = query_snmp_sys_uptime(
                device.ip_address, timeout_sec=timeout_sec, allow_private=allow_private
            )

    history = (
        MonitoringHistory.query.filter_by(device_id=device.id)
        .order_by(MonitoringHistory.checked_at.desc())
        .limit(10)
        .all()
    )
    return jsonify(
        {
            "device": device.to_dict(),
            "liveProbe": live_probe,
            "snmpProbe": snmp_probe,
            "history": [h.to_dict() for h in history],
        }
    )


# -------------------- Metrics, Live Monitoring & History --------------------

@api_bp.get("/metrics")
def get_metrics():
    range_param = request.args.get("range", "24H").upper()
    now = datetime.now(timezone.utc)
    window_map = {
        "1H": timedelta(hours=1),
        "24H": timedelta(hours=24),
        "7D": timedelta(days=7),
        "30D": timedelta(days=30),
    }
    delta = window_map.get(range_param, timedelta(hours=24))
    rows = (
        NetworkMetric.query.filter(NetworkMetric.recorded_at >= now - delta)
        .order_by(NetworkMetric.recorded_at.asc())
        .limit(120)
        .all()
    )
    return jsonify([r.to_dict() for r in rows])


@api_bp.get("/monitoring/live")
def live_monitoring_snapshot():
    host = collect_host_metrics()
    devices = Device.query.order_by(Device.name.asc()).all()
    return jsonify(
        {
            "host": host,
            "devices": [d.to_dict() for d in devices],
            "dataSource": host.get("source", "demo"),
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )


@api_bp.get("/monitoring/history")
def list_monitoring_history():
    device_id = request.args.get("deviceId")
    query = MonitoringHistory.query
    if device_id:
        query = query.filter_by(device_id=device_id)
    rows = query.order_by(MonitoringHistory.checked_at.desc()).limit(50).all()
    return jsonify([r.to_dict() for r in rows])


@api_bp.post("/monitoring/poll")
@require_roles("Network Administrator", "Cloud Architect", "SOC Analyst")
def trigger_monitoring_poll():
    if not current_app.config["ENABLE_ACTIVE_PROBES"]:
        return jsonify({"error": "Active probing is disabled by server configuration."}), 403

    summary = execute_poll_cycle(current_app._get_current_object())
    _record_audit("Executed manual ICMP/SNMPv3 probe sweep", f"{summary['polled']} devices")
    db.session.commit()
    return jsonify(summary)


# -------------------- Alerts & Incidents --------------------

@api_bp.get("/alerts")
def list_alerts():
    alerts = Alert.query.order_by(Alert.created_at.desc()).all()
    return jsonify([a.to_dict() for a in alerts])


@api_bp.post("/alerts")
@require_roles("Network Administrator", "Cloud Architect", "SOC Analyst")
def create_alert():
    data, err_resp = _load_schema(AlertCreateSchema)
    if err_resp:
        return err_resp

    alert = Alert(
        title=data["title"].strip(),
        description=data.get("description", "").strip(),
        severity=data["severity"],
        category=data["category"],
        device_id=data.get("deviceId") or None,
        device_name=data["deviceName"].strip(),
        metric_value=data.get("metricValue", "").strip(),
        threshold_value=data.get("thresholdValue", "").strip(),
        status="Open",
    )
    db.session.add(alert)
    db.session.flush()
    _record_audit(f"Created alert {alert.title}", alert.device_name)
    db.session.commit()
    return jsonify(alert.to_dict()), 201


@api_bp.patch("/alerts/<alert_id>/acknowledge")
@require_roles("Network Administrator", "Cloud Architect", "SOC Analyst")
def acknowledge_alert(alert_id: str):
    alert = Alert.query.get_or_404(alert_id)
    alert.status = "Acknowledged"
    alert.acknowledged_by_id = g.current_user.id
    alert.acknowledged_by = g.current_user.name
    alert.acknowledged_at = datetime.now(timezone.utc)
    _record_audit(f"Acknowledged alert {alert.id}", alert.device_name)
    db.session.commit()
    return jsonify(alert.to_dict())


@api_bp.patch("/alerts/<alert_id>/resolve")
@require_roles("Network Administrator", "Cloud Architect", "SOC Analyst")
def resolve_alert(alert_id: str):
    alert = Alert.query.get_or_404(alert_id)
    alert.status = "Resolved"
    alert.resolved_at = datetime.now(timezone.utc)
    _record_audit(f"Resolved alert {alert.id}", alert.device_name)
    db.session.commit()
    return jsonify(alert.to_dict())


@api_bp.get("/incidents")
def list_incidents():
    incidents = Incident.query.order_by(Incident.created_at.desc()).all()
    return jsonify([inc.to_dict() for inc in incidents])


@api_bp.post("/incidents")
@require_roles("Network Administrator", "Cloud Architect", "SOC Analyst")
def create_incident():
    data, err_resp = _load_schema(IncidentCreateSchema)
    if err_resp:
        return err_resp

    alert = Alert.query.get(data["alertId"])
    if not alert:
        return jsonify({"error": "Referenced alert does not exist."}), 404

    incident = Incident(
        alert_id=alert.id,
        summary=data["summary"].strip(),
        root_cause=data.get("rootCause", "").strip(),
        assigned_to_id=g.current_user.id,
        status=data.get("status", "Investigating"),
    )
    if incident.status == "Resolved":
        incident.resolved_at = datetime.now(timezone.utc)

    db.session.add(incident)
    db.session.flush()
    _record_audit(f"Opened incident for {alert.device_name}", incident.id)
    db.session.commit()
    return jsonify(incident.to_dict()), 201


@api_bp.patch("/incidents/<incident_id>")
@require_roles("Network Administrator", "Cloud Architect", "SOC Analyst")
def update_incident(incident_id: str):
    incident = Incident.query.get_or_404(incident_id)
    data, err_resp = _load_schema(IncidentUpdateSchema)
    if err_resp:
        return err_resp

    if "summary" in data:
        incident.summary = data["summary"].strip()
    if "rootCause" in data:
        incident.root_cause = data["rootCause"].strip()
    if "status" in data:
        incident.status = data["status"]
        if data["status"] == "Resolved":
            incident.resolved_at = datetime.now(timezone.utc)

    _record_audit(f"Updated incident {incident.id}", incident.status)
    db.session.commit()
    return jsonify(incident.to_dict())


# -------------------- Analytics & Reports --------------------

@api_bp.get("/analytics/summary")
def analytics_summary():
    devices = Device.query.all()
    alerts = Alert.query.all()
    incidents = Incident.query.all()
    total = len(devices)
    online = sum(1 for d in devices if d.status == "Online")
    degraded = sum(1 for d in devices if d.status == "Degraded")
    offline = sum(1 for d in devices if d.status == "Offline")
    active_latencies = [d.latency_ms for d in devices if d.status != "Offline"]
    avg_latency = (
        round(sum(active_latencies) / len(active_latencies), 2)
        if active_latencies
        else 0.0
    )
    avg_uptime = round(sum(d.uptime_pct for d in devices) / total, 2) if total else 0.0

    return jsonify(
        {
            "fleet": {
                "totalDevices": total,
                "onlineDevices": online,
                "degradedDevices": degraded,
                "offlineDevices": offline,
                "avgLatencyMs": avg_latency,
                "networkUptimePct": avg_uptime,
            },
            "alerts": {
                "total": len(alerts),
                "open": sum(1 for a in alerts if a.status == "Open"),
                "acknowledged": sum(1 for a in alerts if a.status == "Acknowledged"),
                "resolved": sum(1 for a in alerts if a.status == "Resolved"),
            },
            "incidents": {
                "total": len(incidents),
                "investigating": sum(1 for i in incidents if i.status == "Investigating"),
                "resolved": sum(1 for i in incidents if i.status == "Resolved"),
            },
            "generatedAt": datetime.now(timezone.utc).isoformat(),
        }
    )


@api_bp.get("/reports/export")
@require_auth
def export_report():
    fmt = request.args.get("format", "json").lower()
    devices = Device.query.order_by(Device.name.asc()).all()

    if fmt == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(
            [
                "Device",
                "IP Address",
                "Category",
                "Status",
                "Latency (ms)",
                "Packet Loss (%)",
                "Uptime (%)",
                "Location",
            ]
        )
        for d in devices:
            writer.writerow(
                [
                    d.name,
                    d.ip_address,
                    d.category,
                    d.status,
                    round(d.latency_ms, 2),
                    round(d.packet_loss_pct, 2),
                    round(d.uptime_pct, 2),
                    d.location,
                ]
            )
        _record_audit("Exported CSV infrastructure report", f"{len(devices)} devices")
        db.session.commit()
        return Response(
            buf.getvalue(),
            mimetype="text/csv",
            headers={
                "Content-Disposition": "attachment; filename=cloudnet-inventory-report.csv"
            },
        )

    _record_audit("Exported JSON infrastructure report", f"{len(devices)} devices")
    db.session.commit()
    return jsonify(
        {
            "reportType": request.args.get("type", "device_availability"),
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "generatedBy": g.current_user.email,
            "deviceCount": len(devices),
            "devices": [d.to_dict() for d in devices],
        }
    )


# -------------------- AWS Cloud Infrastructure --------------------

@api_bp.get("/cloud/status")
def cloud_status():
    settings = SystemSetting.query.get(1)
    region = settings.aws_region if settings else current_app.config["AWS_REGION"]
    fallback_rows = [c.to_dict() for c in CloudMetric.query.all()]
    payload = collect_aws_cloud_status(region=region, fallback_instances=fallback_rows)
    return jsonify(payload)


# -------------------- Settings & Security Audit Logs --------------------

@api_bp.get("/settings")
def get_settings():
    settings = SystemSetting.query.get(1)
    if not settings:
        settings = SystemSetting(id=1)
        db.session.add(settings)
        db.session.commit()
    return jsonify(settings.to_dict())


@api_bp.put("/settings")
@require_roles("Network Administrator", "Cloud Architect")
def update_settings():
    data, err_resp = _load_schema(SettingsUpdateSchema)
    if err_resp:
        return err_resp

    settings = SystemSetting.query.get(1) or SystemSetting(id=1)
    field_map = {
        "monitoringIntervalSec": "monitoring_interval_sec",
        "latencyWarningMs": "latency_warning_ms",
        "latencyCriticalMs": "latency_critical_ms",
        "packetLossWarningPct": "packet_loss_warning_pct",
        "packetLossCriticalPct": "packet_loss_critical_pct",
        "bandwidthWarningPct": "bandwidth_warning_pct",
        "cloudCpuCriticalPct": "cloud_cpu_critical_pct",
        "emailAlertsEnabled": "email_alerts_enabled",
        "slackWebhookEnabled": "slack_webhook_enabled",
        "digestFrequency": "digest_frequency",
        "awsRegion": "aws_region",
        "s3TelemetryBucket": "s3_telemetry_bucket",
    }
    for key, attr in field_map.items():
        if key in data:
            val = data[key]
            setattr(settings, attr, val.strip() if isinstance(val, str) else val)

    db.session.add(settings)
    _record_audit("Updated system monitoring thresholds", "system_settings")
    db.session.commit()
    return jsonify(settings.to_dict())


@api_bp.get("/security/audit-logs")
@require_roles("Network Administrator", "SOC Analyst")
def list_audit_logs():
    logs = AuditLog.query.order_by(AuditLog.created_at.desc()).limit(50).all()
    return jsonify([entry.to_dict() for entry in logs])
