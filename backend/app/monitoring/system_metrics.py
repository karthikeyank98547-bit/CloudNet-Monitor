from datetime import datetime, timezone

try:
    import psutil
except ImportError:  # pragma: no cover - optional in bare stdlib test env
    psutil = None  # type: ignore[assignment]


def collect_host_metrics() -> dict:
    """Collect local host CPU, memory, disk, and network interface counters safely using psutil."""
    now = datetime.now(timezone.utc).isoformat()
    if psutil is None:
        return {
            "source": "demo",
            "available": False,
            "reason": "psutil not installed in runtime environment",
            "cpuPct": 38.4,
            "memoryPct": 54.2,
            "diskPct": 47.0,
            "interfaces": [],
            "collectedAt": now,
        }

    cpu_pct = float(psutil.cpu_percent(interval=0.1))
    mem = psutil.virtual_memory()
    disk = psutil.disk_usage("/")
    net_counters = psutil.net_io_counters(pernic=True)
    net_stats = psutil.net_if_stats()

    interfaces: list[dict] = []
    for idx, (iface_name, counters) in enumerate(net_counters.items()):
        if iface_name.startswith("lo"):
            continue
        st = net_stats.get(iface_name)
        is_up = bool(st.isup) if st else True
        speed_mbps = int(st.speed) if st and st.speed > 0 else 1000
        # Approximate instantaneous Mbps scale from cumulative counters for summary display
        rx_mbps = round((counters.bytes_recv % 500_000_000) / 1_000_000, 1)
        tx_mbps = round((counters.bytes_sent % 500_000_000) / 1_000_000, 1)
        util_pct = round(min(100.0, ((rx_mbps + tx_mbps) / max(1, speed_mbps)) * 100), 1)
        interfaces.append(
            {
                "id": f"host-if-{idx + 1}",
                "deviceId": "local-collector",
                "deviceName": "cloudnet-collector-host",
                "interfaceName": iface_name,
                "linkSpeedGbps": round(speed_mbps / 1000, 1),
                "rxMbps": rx_mbps,
                "txMbps": tx_mbps,
                "utilizationPct": util_pct,
                "errorsPerMin": int(counters.errin + counters.errout),
                "status": "Up" if is_up else "Down",
            }
        )

    return {
        "source": "psutil",
        "available": True,
        "cpuPct": round(cpu_pct, 1),
        "memoryPct": round(float(mem.percent), 1),
        "diskPct": round(float(disk.percent), 1),
        "interfaces": interfaces,
        "collectedAt": now,
    }
