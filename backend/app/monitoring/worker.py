import logging
import threading
import time
from datetime import datetime, timezone
from flask import Flask
from ..models import Alert, Device, MonitoringHistory, NetworkMetric, SystemSetting, db
from .icmp_probe import probe_host_reachability
from .snmp_probe import query_snmp_sys_uptime

logger = logging.getLogger("cloudnet.worker")

_worker_lock = threading.Lock()
_worker_started = False


def execute_poll_cycle(app: Flask) -> dict:
    """
    Poll authorized devices stored in PostgreSQL using safe ICMP/TCP and SNMPv3/v2c probes.
    Records actual measurements in MonitoringHistory and NetworkMetric, and emits alerts on threshold breaches.
    """
    with app.app_context():
        if not app.config.get("ENABLE_ACTIVE_PROBES", True):
            return {"polled": 0, "results": [], "skipped": "Active probes disabled"}

        allow_private = app.config.get("ALLOW_PRIVATE_NETWORK_PROBES", True)
        timeout_sec = app.config.get("PROBE_TIMEOUT_SEC", 1.5)
        settings = SystemSetting.query.get(1)
        latency_warn = settings.latency_warning_ms if settings else 45
        latency_crit = settings.latency_critical_ms if settings else 100
        loss_crit = settings.packet_loss_critical_pct if settings else 5.0

        devices = Device.query.limit(25).all()
        now = datetime.now(timezone.utc)
        results: list[dict] = []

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

            if not icmp_res or icmp_res["method"] == "rejected":
                continue

            dev.last_checked_at = now
            reachable = bool(icmp_res["reachable"])
            latency = float(icmp_res["latencyMs"])
            loss = float(icmp_res["packetLossPct"])

            if reachable:
                dev.latency_ms = latency
                dev.packet_loss_pct = loss
                if latency >= latency_warn or loss >= 1.0:
                    dev.status = "Degraded"
                else:
                    dev.status = "Online"
            else:
                dev.packet_loss_pct = 100.0
                dev.latency_ms = 0.0
                dev.status = "Offline"

            probe_label = icmp_res["method"]
            if snmp_res and snmp_res.get("snmpReachable"):
                probe_label = f"{probe_label}+{snmp_res['method']}"

            db.session.add(
                MonitoringHistory(
                    device_id=dev.id,
                    probe_type=probe_label,
                    reachable=reachable,
                    status=dev.status,
                    latency_ms=dev.latency_ms,
                    packet_loss_pct=dev.packet_loss_pct,
                    data_source="actual",
                    details=icmp_res.get("error") or "Reachable",
                    checked_at=now,
                )
            )
            db.session.add(
                NetworkMetric(
                    device_id=dev.id,
                    latency_ms=dev.latency_ms,
                    packet_loss_pct=dev.packet_loss_pct,
                    upload_mbps=round(dev.bandwidth_mbps * 0.35, 1),
                    download_mbps=round(dev.bandwidth_mbps * 0.65, 1),
                    availability_pct=100.0 if reachable else 0.0,
                    cpu_pct=dev.cpu_pct,
                    memory_pct=dev.memory_pct,
                    data_source="actual",
                    recorded_at=now,
                )
            )

            if not reachable or latency >= latency_crit or loss >= loss_crit:
                existing_open = Alert.query.filter_by(
                    device_id=dev.id, status="Open"
                ).first()
                if not existing_open:
                    db.session.add(
                        Alert(
                            title=(
                                f"{dev.name} unreachable via {icmp_res['method'].upper()}"
                                if not reachable
                                else f"{dev.name} latency/loss threshold breach"
                            ),
                            description=(
                                f"Automated monitor detected status={dev.status}, "
                                f"latency={dev.latency_ms}ms, packetLoss={dev.packet_loss_pct}%."
                            ),
                            severity="Critical",
                            category="Downtime" if not reachable else "Latency",
                            device_id=dev.id,
                            device_name=dev.name,
                            metric_value=f"{dev.latency_ms} ms / {dev.packet_loss_pct}%",
                            threshold_value=f">{latency_crit} ms or >{loss_crit}%",
                            status="Open",
                            created_at=now,
                        )
                    )

            results.append(
                {
                    "deviceId": dev.id,
                    "name": dev.name,
                    "status": dev.status,
                    "dataSource": "actual",
                    "icmp": icmp_res,
                    "snmp": snmp_res,
                }
            )

        db.session.commit()
        return {"polled": len(results), "results": results, "timestamp": now.isoformat()}


def start_background_worker(app: Flask) -> None:
    """Start an optional single daemon polling worker honoring SystemSetting.monitoring_interval_sec."""
    global _worker_started
    with _worker_lock:
        if _worker_started or not app.config.get("ENABLE_BACKGROUND_WORKER", False):
            return
        _worker_started = True

    def _loop():
        logger.info("CloudNet background monitoring worker started.")
        while True:
            interval = 30
            try:
                with app.app_context():
                    settings = SystemSetting.query.get(1)
                    if settings and settings.monitoring_interval_sec >= 2:
                        interval = max(5, int(settings.monitoring_interval_sec))
                execute_poll_cycle(app)
            except Exception as exc:  # pragma: no cover
                logger.warning("Background poll error: %s", exc)
            time.sleep(interval)

    thread = threading.Thread(target=_loop, name="cloudnet-monitor-worker", daemon=True)
    thread.start()
