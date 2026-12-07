"""HPC Hub's own VPN forwards a local port to the cluster (core/tunnels.py). asyncssh (Windows) dialed it, but
OpenSSH (macOS, Linux) dialed the cluster directly, so through the own VPN it never got there (2026-12-01)."""

from hpc_hub.core import config, ssh, tunnels
from hpc_hub.core.config import ClusterConfig


def master(cfg=None):
    return ssh.SshMaster(cfg or ClusterConfig(id="t", name="Test", host="login.example.edu"), "jdoe", {},
                         lambda _: None)


def test_through_the_own_vpn_ssh_dials_its_local_port_and_checks_the_clusters_key():
    tunnels.use("login.example.edu", 22, 52011)
    try:
        argv = master().argv("hostname")
        joined = " ".join(argv)
        assert "-o HostName=127.0.0.1" in joined and "-p 52011" in joined
        assert "-o HostKeyAlias=login.example.edu" in joined  # the cluster's own key, not 127.0.0.1's
        assert argv[argv.index("--") + 1] == "login.example.edu"  # same name, so the same login socket
    finally:
        tunnels.drop("login.example.edu", 22)


def test_without_it_ssh_dials_the_cluster():
    argv = master(config.default_clusters()[0]).argv("hostname")
    joined = " ".join(argv)
    assert "HostName=" not in joined and "HostKeyAlias" not in joined
    assert argv[argv.index("-p") + 1] == "22"


def test_the_login_itself_goes_through_it_too(monkeypatch):
    started = []

    class Proc:
        stderr = iter(())

        def poll(self):
            return 255

        def wait(self, timeout=None):
            return 255

    monkeypatch.setattr(ssh.subprocess, "Popen", lambda argv, **kw: started.append(argv) or Proc())
    m = master()
    monkeypatch.setattr(m, "alive", lambda: False)
    tunnels.use("login.example.edu", 22, 52011)
    try:
        try:
            m.start(timeout=1)
        except ssh.SshError:
            pass
    finally:
        tunnels.drop("login.example.edu", 22)
    assert "-M" in started[0] and "HostName=127.0.0.1" in started[0] and "52011" in started[0]
