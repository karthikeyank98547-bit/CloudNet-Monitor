from unittest.mock import MagicMock, patch
import pytest
from botocore.exceptions import NoCredentialsError


def test_health_and_api_docs(client):
    health = client.get("/api/health")
    assert health.status_code == 200
    body = health.get_json()
    assert body["status"] == "ok"
    assert body["database"] == "connected"

    docs = client.get("/api/docs")
    assert docs.status_code == 200
    assert any(ep["path"] == "/api/incidents" for ep in docs.get_json()["endpoints"])


def test_auth_setup_register_login_profile_and_rbac(client):
    status_before = client.get("/api/auth/setup-status").get_json()
    assert status_before["needsSetup"] is True

    setup_res = client.post(
        "/api/auth/setup-admin",
        json={
            "name": "Marcus Vance",
            "email": "m.vance@cloudnet-test.io",
            "password": "StrongAdminPassword1!",
        },
    )
    assert setup_res.status_code == 201
    admin_token = setup_res.get_json()["token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    # Duplicate setup-admin rejected
    dup_setup = client.post(
        "/api/auth/setup-admin",
        json={
            "name": "Another Admin",
            "email": "other@cloudnet-test.io",
            "password": "StrongAdminPassword2!",
        },
    )
    assert dup_setup.status_code == 409

    # Register a Viewer account
    reg_res = client.post(
        "/api/auth/register",
        json={
            "name": "ReadOnly Operator",
            "email": "viewer@cloudnet-test.io",
            "password": "ViewerPassword1!",
            "role": "Viewer",
        },
    )
    assert reg_res.status_code == 201
    viewer_token = reg_res.get_json()["token"]
    viewer_headers = {"Authorization": f"Bearer {viewer_token}"}

    # Viewer cannot create devices (RBAC 403)
    forbidden = client.post(
        "/api/devices",
        headers=viewer_headers,
        json={
            "name": "unauth-rtr-01",
            "ipAddress": "10.20.5.10",
            "location": "DC-1",
            "vendor": "Cisco",
        },
    )
    assert forbidden.status_code == 403

    # Invalid login returns 401
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "viewer@cloudnet-test.io", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    # Profile update and password rotation
    prof_res = client.put(
        "/api/auth/profile",
        headers=viewer_headers,
        json={
            "name": "Updated Viewer Name",
            "currentPassword": "ViewerPassword1!",
            "newPassword": "ViewerPassword2!",
        },
    )
    assert prof_res.status_code == 200
    assert prof_res.get_json()["user"]["name"] == "Updated Viewer Name"

    relogin = client.post(
        "/api/auth/login",
        json={"email": "viewer@cloudnet-test.io", "password": "ViewerPassword2!"},
    )
    assert relogin.status_code == 200

    roles_res = client.get("/api/roles", headers=admin_headers)
    assert roles_res.status_code == 200
    assert len(roles_res.get_json()) >= 4


def test_device_crud_validation_and_health(client, admin_headers):
    # Unauthenticated write blocked with 401
    unauth = client.post(
        "/api/devices",
        json={"name": "rtr-01", "ipAddress": "10.1.1.1", "location": "NYC", "vendor": "Cisco"},
    )
    assert unauth.status_code == 401

    # Validation error for shell characters / invalid IP
    bad = client.post(
        "/api/devices",
        headers=admin_headers,
        json={
            "name": "bad-device",
            "ipAddress": "10.0.0.1; whoami",
            "location": "NYC",
            "vendor": "Cisco",
        },
    )
    assert bad.status_code == 400

    # Create valid device
    created = client.post(
        "/api/devices",
        headers=admin_headers,
        json={
            "name": "core-edge-test-01",
            "ipAddress": "10.20.55.10",
            "macAddress": "AA:BB:CC:DD:EE:10",
            "category": "Router",
            "status": "Online",
            "location": "DC-East Cage B",
            "vendor": "Juniper",
            "osVersion": "Junos 23.4",
            "snmpEnabled": True,
            "icmpEnabled": True,
        },
    )
    assert created.status_code == 201
    dev_id = created.get_json()["id"]

    # Fetch single device and health endpoint
    detail = client.get(f"/api/devices/{dev_id}")
    assert detail.status_code == 200
    assert detail.get_json()["name"] == "core-edge-test-01"

    health = client.get(f"/api/devices/{dev_id}/health")
    assert health.status_code == 200
    assert health.get_json()["device"]["id"] == dev_id

    # Update device
    upd = client.put(
        f"/api/devices/{dev_id}",
        headers=admin_headers,
        json={"status": "Degraded", "location": "DC-West Cage C"},
    )
    assert upd.status_code == 200
    assert upd.get_json()["status"] == "Degraded"

    # Delete device
    deleted = client.delete(f"/api/devices/{dev_id}", headers=admin_headers)
    assert deleted.status_code == 200
    assert client.get(f"/api/devices/{dev_id}").status_code == 404


def test_monitoring_live_poll_and_history_with_mocked_probes(client, admin_headers):
    live = client.get("/api/monitoring/live")
    assert live.status_code == 200
    assert "host" in live.get_json()
    assert len(live.get_json()["devices"]) >= 1

    with patch(
        "app.monitoring.worker.probe_host_reachability",
        return_value={"reachable": True, "latencyMs": 12.5, "packetLossPct": 0.0, "source": "icmp"},
    ), patch(
        "app.monitoring.worker.query_snmp_sys_uptime",
        return_value={"available": True, "version": "v3", "sysUpTime": "12345", "source": "snmpv3"},
    ):
        poll = client.post("/api/monitoring/poll", headers=admin_headers)
        assert poll.status_code == 200
        assert poll.get_json()["polled"] >= 1

    history = client.get("/api/monitoring/history?deviceId=dev-101")
    assert history.status_code == 200
    rows = history.get_json()
    assert any(r["dataSource"] == "actual" for r in rows)


def test_alerts_incidents_analytics_and_exports(client, admin_headers):
    alert_res = client.post(
        "/api/alerts",
        headers=admin_headers,
        json={
            "title": "High BGP Flap Rate",
            "description": "Peer 10.20.0.1 flapped 3 times",
            "severity": "Critical",
            "category": "Latency",
            "deviceId": "dev-101",
            "deviceName": "core-rtr-iad-01",
            "metricValue": "140 ms",
            "thresholdValue": "80 ms",
        },
    )
    assert alert_res.status_code == 201
    alert_id = alert_res.get_json()["id"]

    ack = client.patch(f"/api/alerts/{alert_id}/acknowledge", headers=admin_headers)
    assert ack.status_code == 200
    assert ack.get_json()["status"] == "Acknowledged"

    inc_res = client.post(
        "/api/incidents",
        headers=admin_headers,
        json={
            "alertId": alert_id,
            "summary": "Core BGP peer packet loss investigation",
            "rootCause": "Optical transceiver attenuation",
        },
    )
    assert inc_res.status_code == 201
    inc_id = inc_res.get_json()["id"]

    upd_inc = client.patch(
        f"/api/incidents/{inc_id}",
        headers=admin_headers,
        json={"status": "Resolved"},
    )
    assert upd_inc.status_code == 200
    assert upd_inc.get_json()["status"] == "Resolved"

    summary = client.get("/api/analytics/summary")
    assert summary.status_code == 200
    assert summary.get_json()["fleet"]["totalDevices"] >= 1

    csv_resp = client.get("/api/reports/export?format=csv", headers=admin_headers)
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.content_type
    assert b"IP Address" in csv_resp.data


def test_aws_cloud_status_fallback_and_mocked_boto3(client):
    with patch("app.monitoring.cloud_collector.boto3") as mock_boto:
        mock_boto.client.side_effect = NoCredentialsError()
        res = client.get("/api/cloud/status")
        assert res.status_code == 200
        body = res.get_json()
        assert body["awsConnected"] is False
        assert body["source"] == "demo"

    ec2_mock = MagicMock()
    ec2_mock.describe_instances.return_value = {
        "Reservations": [
            {
                "Instances": [
                    {
                        "InstanceId": "i-0123456789abcdef0",
                        "InstanceType": "t3.medium",
                        "State": {"Name": "running"},
                        "Placement": {"AvailabilityZone": "us-east-1a"},
                        "PrivateIpAddress": "10.0.1.15",
                        "Tags": [{"Key": "Name", "Value": "mock-ec2-node"}],
                    }
                ]
            }
        ]
    }
    s3_mock = MagicMock()
    s3_mock.list_buckets.return_value = {
        "Buckets": [{"Name": "mock-telemetry-bucket"}]
    }
    cw_mock = MagicMock()
    cw_mock.get_metric_statistics.return_value = {
        "Datapoints": [{"Average": 27.5}]
    }

    def _client_factory(service_name, region_name=None):
        return {"ec2": ec2_mock, "s3": s3_mock, "cloudwatch": cw_mock}[service_name]

    with patch("app.monitoring.cloud_collector.boto3") as mock_boto:
        mock_boto.client.side_effect = _client_factory
        res = client.get("/api/cloud/status")
        assert res.status_code == 200
        body = res.get_json()
        assert body["awsConnected"] is True
        assert body["source"] == "aws"
        assert body["instances"][0]["instanceId"] == "i-0123456789abcdef0"
        assert body["instances"][0]["cpuPct"] == 27.5
        assert body["buckets"][0]["name"] == "mock-telemetry-bucket"


def test_error_handlers_404_and_405(client):
    not_found = client.get("/api/does-not-exist")
    assert not_found.status_code == 404
    assert "error" in not_found.get_json()

    bad_method = client.delete("/api/health")
    assert bad_method.status_code == 405
    assert "error" in bad_method.get_json()
