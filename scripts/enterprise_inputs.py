# SPDX-License-Identifier: Apache-2.0
"""Explicit replacements since FV-011. All other historical hashes stay fixed."""
# The earlier generations share these files. Compare the exact old inventory
# against its receipt, and pin replacements in the new qualification manifest.
SHARED_MODULES = {
    'jump-desk.js', 'industry-panel.js', 'industry.js', 'network-view.js', 'pilot-log.js', 'port-view.js', 'settlements.js',
}
ENTERPRISE_MODULES = SHARED_MODULES | {
    'career-desk.js', 'career.js', 'fleet-log.js', 'galactic-log.js', 'hud.js',
    'merchant-view.js', 'merchant-traffic.js', 'merchant-desk.js', 'merchant.js', 'observatory-ui.js', 'port-ui.js', 'view.js',
}
ENTERPRISE_TOOLS = {
    'generation_history.py', 'observatory.py', 'observatory_contract.py',
    'observatory_controller.py', 'package_offline.py', 'qualify-workstation.sh',
    'qualify_merchant.py', 'qualify_observatory.py', 'qualify_release.py',
    'qualify_sovereignty.py', 'qualify_spectacle.py', 'release_audit.py', 'verify_evidence.py',
}
