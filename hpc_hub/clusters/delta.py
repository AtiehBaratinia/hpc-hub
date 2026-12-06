"""NCSA Delta (ACCESS): your NCSA username and NCSA (Kerberos) password, then NCSA Duo. SSH keys are off for general
use, and no VPN. Facts from https://docs.ncsa.illinois.edu/systems/delta/en/latest/ (2026-11-23)."""

from ..backup.model import Purge
from ..core.cluster_settings import FILE_KEYCHAIN, ClusterConfig, ComputeProfile, VsCodeSettings
from .site import Site

DOCS = "https://docs.ncsa.illinois.edu/systems/delta/en/latest/user_guide/"


def cluster() -> ClusterConfig:
    return ClusterConfig(
        id="delta",
        name="NCSA Delta",
        short="Delta",
        org="NCSA",
        username_label="NCSA username",
        host="login.delta.ncsa.illinois.edu",  # "Preferred hostname" (login.html)
        password_only=True,  # "Use of SSH key pairs is disabled for general use" (login.html)
        # jobs need an allocation account (accounts lists yours); the CPU queue, as the docs' examples
        profile=ComputeProfile(cpus=4, mem_gb=16, partition="cpu"),
        # Slurm bills 1000 per core and 512 per GB (TRESBillingWeights=CPU=1000,Mem=512G, MAX_TRES), 1000 per A100,
        # and Delta charges a core-hour or an A100-hour as 1 SU: so 1000 of Slurm's billing is 1 SU (2026-12-01:
        # the window said 8192 SU an hour for 4 cores and 16 GB, 1000 times the real 8)
        billing_per_su=1000,
        vscode=VsCodeSettings(setup=FILE_KEYCHAIN,
                              compute=ComputeProfile(cpus=4, mem_gb=16, time="08:00:00", partition="cpu")),
    )


SITE = Site(
    # /work/hdd "is now your scratch volume", and the table says Purged: No for it
    purge=Purge(days=0, source_url=DOCS + "data_mgmt.html"),
    # Slurm's own names for them (sinfo -o '%P|%G', 2026-12-06), per queue
    gpu_docs=(("nvidia_a40", "gpuA40x4"), ("nvidia_a100", "gpuA100x4"), ("nvidia_a100", "gpuA100x8"),
              ("mi100", "gpuMI100x8"), ("h200", "gpuH200x8")),
    # "GPU Memory (GB)" in architecture.html: Delta's A100s have 40 GB, not 80. The MI100 nodes' ninth GPU is an
    # MI210, and the docs give no memory for it. Unnamed, only the H200 had a memory, so every GPU size picked it
    # (2026-12-06 report: 16 GB asked for an H200, on a queue that has none)
    gpu_types=(("nvidia_a40", "A40", 48), ("nvidia_a100", "A100", 40), ("mi100", "MI100", 32),
               ("mi210", "MI210", 0)),
    catch_all_queues=("full",),  # sinfo lists it with every node's GPUs; the docs' queue table doesn't have it
    help_email="help@ncsa.illinois.edu",
)
