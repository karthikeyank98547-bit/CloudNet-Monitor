import asyncio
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
        UsmUserData,
        get_cmd,
        usmAesCfb128Protocol,
        usmHMACSHAAuthProtocol,
    )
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
    Supports SNMPv3 USM authentication/encryption when SNMP_V3_USER is configured,
    with optional read-only SNMPv2c fallback via SNMP_READ_COMMUNITY.
    """
    if not is_safe_probe_target(target, allow_private=allow_private):
        return {
            "target": target,
            "snmpReachable": False,
            "sysUpTime": None,
            "method": "rejected",
            "dataSource": "rejected",
            "error": "Target blocked by probe safety policy.",
        }

    v3_user = os.environ.get("SNMP_V3_USER", "").strip()
    v3_auth_key = os.environ.get("SNMP_V3_AUTH_KEY", "").strip()
    v3_priv_key = os.environ.get("SNMP_V3_PRIV_KEY", "").strip()
    community = os.environ.get("SNMP_READ_COMMUNITY", "").strip()

    if not v3_user and not community:
        return {
            "target": target,
            "snmpReachable": False,
            "sysUpTime": None,
            "method": "unconfigured",
            "dataSource": "unconfigured",
            "error": "Configure SNMP_V3_USER (and auth/priv keys) or SNMP_READ_COMMUNITY on the server.",
        }

    if SnmpEngine is None:
        return {
            "target": target,
            "snmpReachable": False,
            "sysUpTime": None,
            "method": "unavailable",
            "dataSource": "unavailable",
            "error": "pysnmp library not installed.",
        }

    if v3_user:
        protocol_label = "snmpv3"
        if v3_auth_key and v3_priv_key:
            auth_data = UsmUserData(
                v3_user,
                authKey=v3_auth_key,
                privKey=v3_priv_key,
                authProtocol=usmHMACSHAAuthProtocol,
                privProtocol=usmAesCfb128Protocol,
            )
        elif v3_auth_key:
            auth_data = UsmUserData(
                v3_user,
                authKey=v3_auth_key,
                authProtocol=usmHMACSHAAuthProtocol,
            )
        else:
            auth_data = UsmUserData(v3_user)
    else:
        protocol_label = "snmpv2c"
        auth_data = CommunityData(community, mpModel=1)

    async def _fetch():
        snmp_engine = SnmpEngine()
        try:
            transport = await UdpTransportTarget.create(
                (target, port), timeout=timeout_sec, retries=0
            )
            error_indication, error_status, _, var_binds = await get_cmd(
                snmp_engine,
                auth_data,
                transport,
                ContextData(),
                ObjectType(ObjectIdentity("1.3.6.1.2.1.1.3.0")),
            )
            if error_indication or error_status:
                return {
                    "target": target,
                    "snmpReachable": False,
                    "sysUpTime": None,
                    "method": protocol_label,
                    "dataSource": "actual",
                    "error": str(error_indication or error_status.prettyPrint()),
                }
            value = str(var_binds[0][1]) if var_binds else None
            return {
                "target": target,
                "snmpReachable": True,
                "sysUpTime": value,
                "method": protocol_label,
                "dataSource": "actual",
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
            "method": protocol_label,
            "dataSource": "actual",
            "error": str(exc),
        }
