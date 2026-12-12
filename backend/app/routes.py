from datetime import datetime, timedelta, timezone
from flask import Blueprint, current_app, g, jsonify, request
from sqlalchemy import text
from .auth import (
    get_current_user,
    hash_password,
    issue_access_token,
    require_auth,
    verify_password,
)
from .models import (
    Alert,
    AuditLog,
    CloudMetric,
    Device,
    NetworkMetric,
    SystemSetting,
    User,
    db,
)
from .monitoring.cloud_collector import collect_aws_cloud_status
from .monitoring.icmp_probe import probe_host_reachability
from .monitoring.snmp_probe import query_snmp_sys_uptime
from .monitoring.system_metrics import collect_host_metrics
from .validators import validate_device_payload, validate_email

api_bp = Blueprint("api", __name__, url_prefix="/api")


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
    except Exception:
        db_status = "error"

    return jsonify(
        {
            "status": "ok" if db_status == "connected" else "degraded",
            "database": db_status,
            "version": "1.0.0",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    ), (200 if db_status == "connected" else 503)


# -------------------- Authentication & First-Run Admin Setup --------------------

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

    admin = User(
        name=name,
        email=email,
        password_hash=hash_password(password),
        role="Network Administrator",
        last_login_at=datetime.now(timezone.utc),
    )
    db.session.add(admin)
    db.session.flush()
    _record_audit("Initialized first-run administrator account", email)
    db.session.commit()

    token = issue_access_token(admin)
    return jsonify({"token": token, "user": admin.to_dict()}), 201


@api_bp.post("/auth/login")
def auth_login():
    body = request.get_json(silent=True) or {}
    email = str(body.get("email", "")).strip().lower()
    password = str(body.get("password", ""))

    if not validate_email(email) or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not verify_password(user.password_hash, password):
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


@api_bp.post("/auth/logout")
@require_auth
def auth_logout():
    _record_audit("Signed out of console", g.current_user.email)
    db.session.commit()
    return jsonify({"loggedOut": True})


# -------------------- Devices CRUD --------------------

@api_bp.get("/devices")
def list_devices():
    devices = Device.query.order_by(Device.name.asc()).all()
    return jsonify([d.to_dict() for d in devices])


@api_bp.post("/devices")
@require_auth
def create_device():
    body = request.get_json(silent=True) or {}
    errors = validate_device_payload(body, partial=False)
    if errors:
        return jsonify({"error": next(iter(errors.values())), "errors": errors}), 400

    status = body.get("status", "Online")
    device = Device(
        name=str(body["name"]).strip(),
        ip_address=str(body["ipAddress"]).strip(),
        mac_address=str(body.get("macAddress", "")).strip(),
        category=body.get("category", "Router"),
        status=status,
        location=str(body["location"]).strip(),
        vendor=str(body["vendor"]).strip(),
        os_version=str(body.get("osVersion", "")).strip() or "Linux",
        snmp_enabled=bool(body.get("snmpEnabled", True)),
        icmp_enabled=bool(body.get("icmpEnabled", True)),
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
@require_auth
def update_device(device_id: str):
    device = Device.query.get_or_404(device_id)
    body = request.get_json(silent=True) or {}
    errors = validate_device_payload(body, partial=True)
    if errors:
        return jsonify({"error": next(iter(errors.values())), "errors": errors}), 400

    if "name" in body:
        device.name = str(body["name"]).strip()
    if "ipAddress" in body:
        device.ip_address = str(body["ipAddress"]).strip()
    if "macAddress" in body:
        device.mac_address = str(body["macAddress"]).strip()
    if "category" in body:
        device.category = body["category"]
    if "status" in body:
        device.status = body["status"]
    if "location" in body:
        device.location = str(body["location"]).strip()
    if "vendor" in body:
        device.vendor = str(body["vendor"]).strip()
    if "osVersion" in body:
        device.os_version = str(body["osVersion"]).strip()
    if "snmpEnabled" in body:
        device.snmp_enabled = bool(body["snmpEnabled"])
    if "icmpEnabled" in body:
        device.icmp_enabled = bool(body["icmpEnabled"])

    device.last_checked_at = datetime.now(timezone.utc)
    _record_audit(f"Updated device {device.name}", device.ip_address)
    db.session.commit()
    return jsonify(device.to_dict())


@api_bp.delete("/devices/<device_id>")
@require_auth
def delete_device(device_id: str):
    device = Device.query.get_or_404(device_id)
    name = device.name
    ip_addr = device.ip_address
    db.session.delete(device)
    _record_audit(f"Removed device {name}", ip_addr)
    db.session.commit()
    return jsonify({"deleted": True, "id": device_id})


# -------------------- Metrics & Safe Network Probing --------------------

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
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )


@api_bp.post("/monitoring/poll")
@require_auth
def trigger_monitoring_poll():
    if not current_app.config["ENABLE_ACTIVE_PROBES"]:
        return jsonify({"error": "Active probing is disabled by server configuration."}), 403

    allow_private = current_app.config["ALLOW_PRIVATE_NETWORK_PROBES"]
    timeout_sec = current_app.config["PROBE_TIMEOUT_SEC"]

    devices = Device.query.limit(20).all()
    results: list[dict] = []
    now = datetime.now(timezone.utc)

    for dev in devices:
        icmp_res = (
            probe_host_reachability(
                dev.ip_address, timeout_sec=timeout_sec, allow_private=allow_private
            )
            if dev.icmp_enabled
            else None
        )
        snmp_res = (
            query_snmp_sys_uptime(
                dev.ip_address, timeout_sec=timeout_sec, allow_private=allow_private
            )
            if dev.snmp_enabled
            else None
        )

        if icmp_res and icmp_res["method"] != "rejected":
            dev.last_checked_at = now
            if icmp_res["reachable"]:
                dev.latency_ms = icmp_res["latencyMs"]
                dev.packet_loss_pct = icmp_res["packetLossPct"]
                dev.status = "Degraded" if dev.latency_ms > 45 else "Online"
            results.append(
                {
                    "deviceId": dev.id,
                    "name": dev.name,
                    "icmp": icmp_res,
                    "snmp": snmp_res,
                }
            )

    _record_audit("Executed manual ICMP/SNMP probe sweep", f"{len(results)} devices")
    db.session.commit()
    return jsonify({"polled": len(results), "results": results, "timestamp": now.isoformat()})


# -------------------- Alerts & Incidents --------------------

@api_bp.get("/alerts")
def list_alerts():
    alerts = Alert.query.order_by(Alert.created_at.desc()).all()
    return jsonify([a.to_dict() for a in alerts])


@api_bp.patch("/alerts/<alert_id>/acknowledge")
@require_auth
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
@require_auth
def resolve_alert(alert_id: str):
    alert = Alert.query.get_or_404(alert_id)
    alert.status = "Resolved"
    alert.resolved_at = datetime.now(timezone.utc)
    _record_audit(f"Resolved alert {alert.id}", alert.device_name)
    db.session.commit()
    return jsonify(alert.to_dict())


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
@require_auth
def update_settings():
    body = request.get_json(silent=True) or {}
    settings = SystemSetting.query.get(1) or SystemSetting(id=1)

    if "monitoringIntervalSec" in body:
        settings.monitoring_interval_sec = int(body["monitoringIntervalSec"])
    if "latencyWarningMs" in body:
        settings.latency_warning_ms = int(body["latencyWarningMs"])
    if "latencyCriticalMs" in body:
        settings.latency_critical_ms = int(body["latencyCriticalMs"])
    if "packetLossWarningPct" in body:
        settings.packet_loss_warning_pct = float(body["packetLossWarningPct"])
    if "packetLossCriticalPct" in body:
        settings.packet_loss_critical_pct = float(body["packetLossCriticalPct"])
    if "bandwidthWarningPct" in body:
        settings.bandwidth_warning_pct = int(body["bandwidthWarningPct"])
    if "cloudCpuCriticalPct" in body:
        settings.cloud_cpu_critical_pct = int(body["cloudCpuCriticalPct"])
    if "emailAlertsEnabled" in body:
        settings.email_alerts_enabled = bool(body["emailAlertsEnabled"])
    if "slackWebhookEnabled" in body:
        settings.slack_webhook_enabled = bool(body["slackWebhookEnabled"])
    if "awsRegion" in body:
        settings.aws_region = str(body["awsRegion"]).strip()[:32]
    if "s3TelemetryBucket" in body:
        settings.s3_telemetry_bucket = str(body["s3TelemetryBucket"]).strip()[:128]

    db.session.add(settings)
    _record_audit("Updated system monitoring thresholds", "system_settings")
    db.session.commit()
    return jsonify(settings.to_dict())


@api_bp.get("/security/audit-logs")
@require_auth
def list_audit_logs():
    logs = AuditLog.query.order_by(AuditLog.created_at.desc()).limit(50).all()
    return jsonify([entry.to_dict() for entry in logs])
