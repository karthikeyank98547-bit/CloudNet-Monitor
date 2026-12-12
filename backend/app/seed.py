from datetime import datetime, timedelta, timezone
import math
from flask import current_app
from .auth import hash_password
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


def seed_database_if_empty() -> None:
    """Populate RBAC roles and demonstration seed rows if tables are empty."""
    now = datetime.now(timezone.utc)

    role_specs = [
        (
            "Network Administrator",
            "Full infrastructure lifecycle, device registration, thresholds, and user management.",
            "devices:write,alerts:write,incidents:write,settings:write,monitoring:poll,audit:read",
        ),
        (
            "Cloud Architect",
            "Read/write AWS observability scope, capacity reports, and monitoring controls.",
            "devices:write,alerts:write,incidents:write,cloud:read,monitoring:poll",
        ),
        (
            "SOC Analyst",
            "Incident triage, alert acknowledgement/resolution, and security audit review.",
            "alerts:write,incidents:write,audit:read,monitoring:read",
        ),
        (
            "Viewer",
            "Read-only telemetry dashboards, topology visualization, and report exports.",
            "devices:read,metrics:read,alerts:read",
        ),
    ]

    if Role.query.count() == 0:
        for role_name, desc, perms in role_specs:
            db.session.add(Role(name=role_name, description=desc, permissions=perms))
        db.session.flush()

    admin_role = Role.query.filter_by(name="Network Administrator").first()

    # Seed initial admin only when ADMIN_BOOTSTRAP_PASSWORD env var is explicitly supplied
    bootstrap_pw = current_app.config.get("ADMIN_BOOTSTRAP_PASSWORD", "")
    admin_email = current_app.config.get("ADMIN_EMAIL", "m.vance@cloudnet-noc.io")
    if bootstrap_pw and User.query.count() == 0:
        admin = User(
            name="Marcus Vance",
            email=admin_email,
            password_hash=hash_password(bootstrap_pw),
            role="Network Administrator",
            role_id=admin_role.id if admin_role else None,
        )
        db.session.add(admin)

    if SystemSetting.query.count() == 0:
        db.session.add(
            SystemSetting(
                id=1,
                aws_region=current_app.config["AWS_REGION"],
                cloudwatch_namespace=current_app.config["CLOUDWATCH_NAMESPACE"],
                s3_telemetry_bucket=current_app.config["S3_TELEMETRY_BUCKET"],
                iam_role_arn=current_app.config["IAM_ROLE_ARN"],
            )
        )

    if Device.query.count() == 0:
        initial_devices = [
            Device(
                id="dev-101",
                name="core-rtr-iad-01",
                ip_address="10.20.0.1",
                mac_address="00:1B:44:11:3A:B7",
                category="Router",
                status="Online",
                location="DC-East Ashburn · Rack A01",
                vendor="Cisco Catalyst 8500",
                os_version="IOS-XE 17.12.2",
                latency_ms=6.4,
                packet_loss_pct=0.0,
                uptime_pct=99.99,
                cpu_pct=34.0,
                memory_pct=46.0,
                bandwidth_mbps=6420.0,
                snmp_enabled=True,
                icmp_enabled=True,
                last_checked_at=now,
            ),
            Device(
                id="dev-102",
                name="core-rtr-sfo-02",
                ip_address="10.30.0.1",
                mac_address="00:1B:44:11:3A:C9",
                category="Router",
                status="Online",
                location="DC-West San Jose · Rack B04",
                vendor="Juniper MX204",
                os_version="Junos OS 23.4R1",
                latency_ms=14.8,
                packet_loss_pct=0.02,
                uptime_pct=99.97,
                cpu_pct=41.0,
                memory_pct=52.0,
                bandwidth_mbps=4890.0,
                snmp_enabled=True,
                icmp_enabled=True,
                last_checked_at=now,
            ),
            Device(
                id="dev-103",
                name="dist-sw-iad-11",
                ip_address="10.20.4.11",
                mac_address="44:4C:A8:21:90:12",
                category="Switch",
                status="Online",
                location="DC-East Ashburn · Rack A04",
                vendor="Arista 7050X3",
                os_version="EOS 4.31.1F",
                latency_ms=4.1,
                packet_loss_pct=0.0,
                uptime_pct=99.98,
                cpu_pct=28.0,
                memory_pct=39.0,
                bandwidth_mbps=8140.0,
                snmp_enabled=True,
                icmp_enabled=True,
                last_checked_at=now,
            ),
            Device(
                id="dev-104",
                name="dist-sw-sfo-14",
                ip_address="10.30.4.14",
                mac_address="44:4C:A8:21:90:88",
                category="Switch",
                status="Degraded",
                location="DC-West San Jose · Rack B08",
                vendor="Arista 7050X3",
                os_version="EOS 4.31.1F",
                latency_ms=58.6,
                packet_loss_pct=1.45,
                uptime_pct=98.84,
                cpu_pct=79.0,
                memory_pct=71.0,
                bandwidth_mbps=3420.0,
                snmp_enabled=True,
                icmp_enabled=True,
                last_checked_at=now,
            ),
            Device(
                id="dev-105",
                name="pg-db-primary-01",
                ip_address="10.20.12.40",
                mac_address="B4:96:91:7A:44:10",
                category="Server",
                status="Online",
                location="DC-East Ashburn · Cage C02",
                vendor="Dell PowerEdge R760",
                os_version="Ubuntu 24.04.1 LTS",
                latency_ms=3.2,
                packet_loss_pct=0.0,
                uptime_pct=99.99,
                cpu_pct=62.0,
                memory_pct=74.0,
                bandwidth_mbps=2740.0,
                snmp_enabled=True,
                icmp_enabled=True,
                last_checked_at=now,
            ),
            Device(
                id="dev-106",
                name="flask-telemetry-api",
                ip_address="10.20.12.52",
                mac_address="B4:96:91:7A:44:52",
                category="Server",
                status="Online",
                location="DC-East Ashburn · Cage C03",
                vendor="HPE ProLiant DL380",
                os_version="Ubuntu 24.04.1 LTS",
                latency_ms=5.7,
                packet_loss_pct=0.0,
                uptime_pct=99.95,
                cpu_pct=47.0,
                memory_pct=58.0,
                bandwidth_mbps=1850.0,
                snmp_enabled=True,
                icmp_enabled=True,
                last_checked_at=now,
            ),
            Device(
                id="dev-107",
                name="edge-fw-dmz-01",
                ip_address="172.16.1.254",
                mac_address="08:5B:0E:91:04:FE",
                category="Other",
                status="Online",
                location="DC-East Perimeter · DMZ",
                vendor="Fortinet FortiGate 600F",
                os_version="FortiOS 7.4.3",
                latency_ms=9.1,
                packet_loss_pct=0.0,
                uptime_pct=99.99,
                cpu_pct=38.0,
                memory_pct=49.0,
                bandwidth_mbps=5120.0,
                snmp_enabled=True,
                icmp_enabled=True,
                last_checked_at=now,
            ),
            Device(
                id="dev-108",
                name="aws-vpc-gw-east",
                ip_address="10.20.99.2",
                mac_address="02:8F:2C:71:11:02",
                category="Virtual Machine",
                status="Online",
                location="AWS us-east-1a · Transit VPC",
                vendor="AWS EC2 Transit GW",
                os_version="Amazon Linux 2023",
                latency_ms=18.4,
                packet_loss_pct=0.05,
                uptime_pct=99.96,
                cpu_pct=31.0,
                memory_pct=42.0,
                bandwidth_mbps=3910.0,
                snmp_enabled=False,
                icmp_enabled=True,
                last_checked_at=now,
            ),
            Device(
                id="dev-109",
                name="snmp-poller-vm-02",
                ip_address="10.30.18.19",
                mac_address="02:8F:2C:71:11:19",
                category="Virtual Machine",
                status="Degraded",
                location="AWS us-west-2b · Monitor Subnet",
                vendor="AWS EC2 c6i.xlarge",
                os_version="Ubuntu 24.04 LTS",
                latency_ms=72.3,
                packet_loss_pct=2.1,
                uptime_pct=97.6,
                cpu_pct=86.0,
                memory_pct=81.0,
                bandwidth_mbps=940.0,
                snmp_enabled=True,
                icmp_enabled=True,
                last_checked_at=now,
            ),
            Device(
                id="dev-110",
                name="noc-admin-ws-04",
                ip_address="10.20.40.104",
                mac_address="A4:83:E7:29:5C:04",
                category="Workstation",
                status="Online",
                location="HQ Operations Floor · Desk 4",
                vendor="Lenovo ThinkStation P3",
                os_version="Ubuntu 24.04 Desktop",
                latency_ms=11.2,
                packet_loss_pct=0.0,
                uptime_pct=99.4,
                cpu_pct=24.0,
                memory_pct=44.0,
                bandwidth_mbps=320.0,
                snmp_enabled=False,
                icmp_enabled=True,
                last_checked_at=now,
            ),
            Device(
                id="dev-111",
                name="backup-nas-sfo-02",
                ip_address="10.30.22.80",
                mac_address="00:11:32:D9:88:80",
                category="Server",
                status="Offline",
                location="DC-West San Jose · Rack D01",
                vendor="Synology RS2423RP+",
                os_version="DSM 7.2.1",
                latency_ms=0.0,
                packet_loss_pct=100.0,
                uptime_pct=93.12,
                cpu_pct=0.0,
                memory_pct=0.0,
                bandwidth_mbps=0.0,
                snmp_enabled=True,
                icmp_enabled=True,
                last_checked_at=now - timedelta(minutes=11),
            ),
            Device(
                id="dev-112",
                name="branch-sw-nyc-03",
                ip_address="10.40.8.3",
                mac_address="70:DB:98:32:10:03",
                category="Switch",
                status="Online",
                location="NYC Branch Office · MDF",
                vendor="Cisco Catalyst 9300",
                os_version="IOS-XE 17.9.4",
                latency_ms=22.9,
                packet_loss_pct=0.1,
                uptime_pct=99.91,
                cpu_pct=29.0,
                memory_pct=45.0,
                bandwidth_mbps=1460.0,
                snmp_enabled=True,
                icmp_enabled=True,
                last_checked_at=now,
            ),
        ]
        db.session.add_all(initial_devices)
        db.session.flush()

        for i in range(24):
            ts = now - timedelta(hours=23 - i)
            wave = math.sin((i + 1) * 0.55)
            db.session.add(
                NetworkMetric(
                    device_id="dev-101",
                    latency_ms=round(16.5 + abs(wave) * 8.4, 2),
                    packet_loss_pct=round(0.15 + abs(wave) * 0.25, 2),
                    upload_mbps=round(2650 + wave * 480, 1),
                    download_mbps=round(6150 + wave * 1100, 1),
                    availability_pct=round(99.85 - abs(wave) * 0.45, 2),
                    cpu_pct=34.0,
                    memory_pct=46.0,
                    data_source="demo",
                    recorded_at=ts,
                )
            )

        db.session.add_all(
            [
                MonitoringHistory(
                    device_id="dev-101",
                    probe_type="icmp+snmpv3",
                    reachable=True,
                    status="Online",
                    latency_ms=6.4,
                    packet_loss_pct=0.0,
                    data_source="demo",
                    details="Initial seeded telemetry snapshot",
                    checked_at=now,
                ),
                MonitoringHistory(
                    device_id="dev-111",
                    probe_type="icmp",
                    reachable=False,
                    status="Offline",
                    latency_ms=0.0,
                    packet_loss_pct=100.0,
                    data_source="demo",
                    details="Initial seeded unreachable state",
                    checked_at=now - timedelta(minutes=11),
                ),
            ]
        )

    if CloudMetric.query.count() == 0:
        db.session.add_all(
            [
                CloudMetric(
                    instance_id="i-0a94f82e11c48b210",
                    instance_name="cloudnet-flask-prod-01",
                    instance_type="c6i.2xlarge",
                    region="us-east-1",
                    availability_zone="us-east-1a",
                    state="running",
                    private_ip="10.20.99.14",
                    cpu_pct=44.0,
                    memory_pct=61.0,
                    storage_used_gb=118.0,
                    storage_total_gb=250.0,
                    network_in_mbps=412.0,
                    network_out_mbps=298.0,
                    uptime_hours=1482,
                    data_source="demo",
                    recorded_at=now,
                ),
                CloudMetric(
                    instance_id="i-0c31e97a44d20f981",
                    instance_name="cloudnet-pg-replica-01",
                    instance_type="r6i.xlarge",
                    region="us-east-1",
                    availability_zone="us-east-1b",
                    state="running",
                    private_ip="10.20.99.28",
                    cpu_pct=58.0,
                    memory_pct=76.0,
                    storage_used_gb=640.0,
                    storage_total_gb=1000.0,
                    network_in_mbps=685.0,
                    network_out_mbps=540.0,
                    uptime_hours=2140,
                    data_source="demo",
                    recorded_at=now,
                ),
                CloudMetric(
                    instance_id="i-07b2d18c90f33e412",
                    instance_name="snmp-poller-west-02",
                    instance_type="c6i.xlarge",
                    region="us-west-2",
                    availability_zone="us-west-2b",
                    state="degraded",
                    private_ip="10.30.18.19",
                    cpu_pct=86.0,
                    memory_pct=81.0,
                    storage_used_gb=92.0,
                    storage_total_gb=150.0,
                    network_in_mbps=215.0,
                    network_out_mbps=184.0,
                    uptime_hours=612,
                    data_source="demo",
                    recorded_at=now,
                ),
                CloudMetric(
                    instance_id="i-0f88a12b65e71c009",
                    instance_name="cloudnet-batch-reporter",
                    instance_type="t3.large",
                    region="us-east-1",
                    availability_zone="us-east-1c",
                    state="running",
                    private_ip="10.20.99.45",
                    cpu_pct=22.0,
                    memory_pct=38.0,
                    storage_used_gb=46.0,
                    storage_total_gb=100.0,
                    network_in_mbps=94.0,
                    network_out_mbps=72.0,
                    uptime_hours=980,
                    data_source="demo",
                    recorded_at=now,
                ),
            ]
        )

    if Alert.query.count() == 0:
        a1 = Alert(
            id="alt-501",
            title="Storage host unreachable via ICMP & SNMP",
            description="backup-nas-sfo-02 failed 5 consecutive ICMP echo requests and SNMPv3 polling timed out on port 161.",
            severity="Critical",
            category="Downtime",
            device_id="dev-111",
            device_name="backup-nas-sfo-02",
            metric_value="100% packet loss",
            threshold_value="> 5.0% loss",
            status="Open",
            created_at=now - timedelta(minutes=11),
        )
        a2 = Alert(
            id="alt-502",
            title="EC2 poller CPU saturation warning",
            description="CloudWatch CPUUtilization on snmp-poller-west-02 crossed 85% sustained over 3 evaluation periods.",
            severity="Critical",
            category="Cloud Threshold",
            device_id="dev-109",
            device_name="snmp-poller-vm-02",
            metric_value="86.0% CPU",
            threshold_value="> 85.0% CPU",
            status="Open",
            created_at=now - timedelta(minutes=18),
        )
        a3 = Alert(
            id="alt-503",
            title="Elevated RTT and packet drops on West switch",
            description="dist-sw-sfo-14 uplink Ethernet24/1 is experiencing micro-burst queue drops and latency above 45ms.",
            severity="Warning",
            category="Latency",
            device_id="dev-104",
            device_name="dist-sw-sfo-14",
            metric_value="58.6 ms / 1.45% loss",
            threshold_value="> 45 ms / > 1.0%",
            status="Acknowledged",
            acknowledged_by="Marcus Vance",
            acknowledged_at=now - timedelta(minutes=42),
            created_at=now - timedelta(minutes=48),
        )
        a4 = Alert(
            id="alt-504",
            title="Uplink bandwidth threshold exceeded (81.4%)",
            description="dist-sw-iad-11 Ethernet49/1 aggregate throughput crossed the 80% capacity planning watermark.",
            severity="Warning",
            category="Packet Loss",
            device_id="dev-103",
            device_name="dist-sw-iad-11",
            metric_value="8.14 Gbps",
            threshold_value="> 8.00 Gbps",
            status="Open",
            created_at=now - timedelta(minutes=60),
        )
        db.session.add_all([a1, a2, a3, a4])
        db.session.flush()
        db.session.add(
            Incident(
                id="inc-701",
                alert_id=a1.id,
                summary="NAS storage host outage investigation in DC-West San Jose",
                root_cause="Pending physical rack PDU & SFP transceiver verification",
                status="Investigating",
            )
        )

    if AuditLog.query.count() == 0:
        db.session.add(
            AuditLog(
                actor="System Bootstrap",
                role="System",
                action="Initialized PostgreSQL RBAC and demonstration seed data",
                target="cloudnet_db",
                source_ip="127.0.0.1",
                outcome="Success",
                created_at=now,
            )
        )

    db.session.commit()
