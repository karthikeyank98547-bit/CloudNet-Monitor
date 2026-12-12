import os
from datetime import datetime, timedelta, timezone

try:
    import boto3
    from botocore.exceptions import BotoCoreError, ClientError, NoCredentialsError
except ImportError:  # pragma: no cover
    boto3 = None  # type: ignore[assignment]
    BotoCoreError = ClientError = NoCredentialsError = Exception  # type: ignore[assignment]


def collect_aws_cloud_status(region: str, fallback_instances: list[dict]) -> dict:
    """
    Query AWS EC2, CloudWatch, and S3 metadata via server-side IAM role or env credentials.
    Never fabricates live AWS metrics when credentials are absent; returns an explicit
    awsConnected=False status with clearly labelled DEMO DATA fallback.
    """
    now = datetime.now(timezone.utc)

    if boto3 is None:
        return {
            "source": "demo",
            "configured": False,
            "awsConnected": False,
            "statusMessage": "boto3 SDK not installed; displaying DEMO DATA fallback.",
            "region": region,
            "instances": fallback_instances,
            "buckets": _demo_buckets(),
            "cloudWatchSeries": _demo_cloudwatch_series(),
            "checkedAt": now.isoformat(),
        }

    try:
        ec2 = boto3.client("ec2", region_name=region)
        cw = boto3.client("cloudwatch", region_name=region)
        s3 = boto3.client("s3", region_name=region)

        reservations = ec2.describe_instances(MaxResults=20).get("Reservations", [])
        instances: list[dict] = []

        for res in reservations:
            for inst in res.get("Instances", []):
                inst_id = inst.get("InstanceId", "")
                name_tag = next(
                    (t["Value"] for t in inst.get("Tags", []) if t.get("Key") == "Name"),
                    inst_id,
                )
                state = inst.get("State", {}).get("Name", "unknown")

                cpu_stats = cw.get_metric_statistics(
                    Namespace="AWS/EC2",
                    MetricName="CPUUtilization",
                    Dimensions=[{"Name": "InstanceId", "Value": inst_id}],
                    StartTime=now - timedelta(minutes=15),
                    EndTime=now,
                    Period=300,
                    Statistics=["Average"],
                )
                datapoints = cpu_stats.get("Datapoints", [])
                cpu_val = round(datapoints[-1]["Average"], 1) if datapoints else 0.0

                instances.append(
                    {
                        "id": inst_id,
                        "instanceId": inst_id,
                        "name": name_tag,
                        "instanceType": inst.get("InstanceType", "t3.medium"),
                        "region": region,
                        "availabilityZone": inst.get("Placement", {}).get(
                            "AvailabilityZone", f"{region}a"
                        ),
                        "state": state,
                        "privateIp": inst.get("PrivateIpAddress", "0.0.0.0"),
                        "cpuPct": cpu_val,
                        "memoryPct": 0.0,
                        "storageUsedGb": 0.0,
                        "storageTotalGb": 100.0,
                        "networkInMbps": 0.0,
                        "networkOutMbps": 0.0,
                        "uptimeHours": 0,
                        "dataSource": "aws",
                    }
                )

        bucket_resp = s3.list_buckets().get("Buckets", [])
        buckets = [
            {
                "id": f"s3-{idx + 1}",
                "name": b["Name"],
                "region": region,
                "storageClass": "S3 Standard",
                "objectCount": 0,
                "sizeGb": 0.0,
                "encryption": "SSE-S3",
                "publicAccessBlocked": True,
                "lastSyncedAt": now.isoformat(),
            }
            for idx, b in enumerate(bucket_resp[:10])
        ]

        return {
            "source": "aws",
            "configured": True,
            "awsConnected": True,
            "statusMessage": f"Connected to AWS ({region}) via IAM / Boto3.",
            "region": region,
            "instances": instances,
            "buckets": buckets,
            "cloudWatchSeries": [],
            "checkedAt": now.isoformat(),
        }
    except (NoCredentialsError, ClientError, BotoCoreError, Exception) as exc:
        return {
            "source": "demo",
            "configured": False,
            "awsConnected": False,
            "statusMessage": f"AWS credentials unavailable ({type(exc).__name__}); showing DEMO DATA fallback.",
            "region": region,
            "instances": fallback_instances,
            "buckets": _demo_buckets(),
            "cloudWatchSeries": _demo_cloudwatch_series(),
            "checkedAt": now.isoformat(),
        }


def _demo_buckets() -> list[dict]:
    now = datetime.now(timezone.utc).isoformat()
    bucket_name = os.environ.get(
        "S3_TELEMETRY_BUCKET", "cloudnet-telemetry-archive-prod"
    )
    return [
        {
            "id": "s3-1",
            "name": bucket_name,
            "region": "us-east-1",
            "storageClass": "S3 Intelligent-Tiering",
            "objectCount": 148920,
            "sizeGb": 412.6,
            "encryption": "SSE-KMS",
            "publicAccessBlocked": True,
            "lastSyncedAt": now,
        },
        {
            "id": "s3-2",
            "name": "cloudnet-pcap-audit-vault",
            "region": "us-east-1",
            "storageClass": "S3 Standard-IA",
            "objectCount": 19450,
            "sizeGb": 186.4,
            "encryption": "SSE-KMS",
            "publicAccessBlocked": True,
            "lastSyncedAt": now,
        },
        {
            "id": "s3-3",
            "name": "cloudnet-compliance-reports",
            "region": "us-west-2",
            "storageClass": "S3 Standard",
            "objectCount": 4320,
            "sizeGb": 24.8,
            "encryption": "SSE-S3",
            "publicAccessBlocked": True,
            "lastSyncedAt": now,
        },
    ]


def _demo_cloudwatch_series() -> list[dict]:
    return [
        {"time": "15:00", "ec2CpuAvg": 42, "ec2MemoryAvg": 58, "ebsReadOps": 1420, "s3Requests": 3100},
        {"time": "16:00", "ec2CpuAvg": 48, "ec2MemoryAvg": 61, "ebsReadOps": 1680, "s3Requests": 3540},
        {"time": "17:00", "ec2CpuAvg": 56, "ec2MemoryAvg": 64, "ebsReadOps": 2150, "s3Requests": 4220},
        {"time": "18:00", "ec2CpuAvg": 51, "ec2MemoryAvg": 62, "ebsReadOps": 1890, "s3Requests": 3890},
        {"time": "19:00", "ec2CpuAvg": 63, "ec2MemoryAvg": 67, "ebsReadOps": 2480, "s3Requests": 4650},
        {"time": "20:00", "ec2CpuAvg": 54, "ec2MemoryAvg": 64, "ebsReadOps": 1940, "s3Requests": 4120},
    ]
