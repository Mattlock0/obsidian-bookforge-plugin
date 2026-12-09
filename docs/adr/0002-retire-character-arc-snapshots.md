# Retire character arc snapshots without migration

Continuity streams take over character arc tracking. Remove the snapshot editor and Audit arc view, leaving existing snapshot and tracked-character fields untouched in the vault. Old snapshots describe internal or external states without a direction, so converting them would assign graph meaning the writer never recorded.

Consistency remains the default revision decision. Existing `continuity` values and decisions without a type display as Consistency, preserving the 1.x frontmatter contract.
