import os
from ..validators import is_safe_probe_target

try:
    from pysnmp.hlapi.v3arch.asyncio import (
        CommunityData,
        ContextData,
        ObjectIdentity,
        ObjectType,
        SnmpEngine,
        UdpTransportTarget,
        get_cmd,
    )
    import asyncio
except ImportError:  # pragma: no cover
    SnmpEngine = None  # type: ignore[assignment]


def query_snmp_sys_uptime(
    target: str,
    port: int = 161,
    timeout_sec: float = 1.5,
    allow_private: bool = True,
) -> dict:
    """
    Safe read-only SNMP GET query for sysUpTime (OID 1.3.6.1.2.1.1.3.0).
    Community string is read exclusively from SNMP_READ_COMMUNITY env var when configured.
    """
    if not is_safe_probe_target(target, allow_private=allow_private):
        return {
            "target": target,
            "snmpReachable": False,
            "sysUpTime": None,
            "method": "rejected",
            "error": "Target blocked by probe safety policy.",
        }

    community = os.environ.get("SNMP_READ_COMMUNITY", "")
    if not community:
        return {
            "target": target,
            "snmpReachable": False,
            "sysUpTime": None,
            "method": "unconfigured",
            "error": "SNMP_READ_COMMUNITY is not configured on the server.",
        }

    if SnmpEngine is None:
        return {
            "target": target,
            "snmpReachable": False,
            "sysUpTime": None,
            "method": "unavailable",
            "error": "pysnmp library not installed.",
        }

    async def _fetch():
        snmp_engine = SnmpEngine()
        try:
            transport = await UdpTransportTarget.create(
                (target, port), timeout=timeout_sec, retries=0
            )
            error_indication, error_status, _, var_binds = await get_cmd(
                snmp_engine,
                CommunityData(community, mpModel=1),
                transport,
                ContextData(),
                ObjectType(ObjectIdentity("1.3.6.1.2.1.1.3.0")),
            )
            if error_indication or error_status:
                return {
                    "target": target,
                    "snmpReachable": False,
                    "sysUpTime": None,
                    "method": "snmpv2c",
                    "error": str(error_indication or error_status.prettyPrint()),
                }
            value = str(var_binds[0][1]) if var_binds else None
            return {
                "target": target,
                "snmpReachable": True,
                "sysUpTime": value,
                "method": "snmpv2c",
                "error": None,
            }
        finally:
            snmp_engine.close_dispatcher()

    try:
        return asyncio.run(_fetch())
    except Exception as exc:
        return {
            "target": target,
            "snmpReachable": False,
            "sysUpTime": None,
            "method": "snmpv2c",
            "error": str(exc),
        }
