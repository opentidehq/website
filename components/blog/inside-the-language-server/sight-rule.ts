/** The rule of the figure, whole. opentide 1.5.2 reports the nine findings in `sight.tsx` on it. */
export const RULE = `name: Encoded PowerShell

metadata:
  uuid: 5b0c1d5e-8f1a-4a57-9f0e-2f3b6d1c7a91
  schema: rule::1.0
  version: 1
  created: 2026-12-01
  modified: 2026-12-20
  tlp: clear
  author: detections@example.com
  organisation:
    uuid: 0f3a7c52-6b1e-4d18-9a45-7c2e8d9b1f60
    name: Example

description: |
  PowerShell runs an encoded command.
status: STAGING
severity: High
techniques:
  - T1059.01
detection_model: 00000000-0000-4000-8002-000000000002

response:
  alert_severity: High

configurations:
  sentinel:
    status: STAGING
    query: |
      DeviceProcessEvents
      | where FileName =~ "powershell.exe"
      | where ProcessCommandLne has "-enc"
    scheduling:
      frequency: PT1H
      lookback: PT30M
    alert:
      title: Encoded PowerShell
      suppression: false
    grouping:
      event: SingleAlert
      alert:
        enabled: false
  splunk:
    status: STAGING
    query: |
      index=windows Image="*\\\\powershell.exe" CommandLine="*-enc*"
      | stats count by host
      | wehre count > 5
    scheduling:
      schedule:
        cron: "0 * * * *"
  elastic:
    status: STAGING
    type: esql
    query: |
      FROM logs-endpoint.*
      | WHERE process.name == "powershell.exe"
      | STATS hits = COUNT(*) BY host.name
      | KEP hits
    scheduling:
      interval: 1h
  crowdstrike:
    status: STAGING
    query: |
      #event_simpleName=ProcessRollup2
      | CommandLine=/-enc/i
      | gropBy([ComputerName], function=count())
    details:
      trigger: verbose
      outcome: detection
    schedule:
      frequency: 1h
      lookback: 2h
  google_secops:
    status: STAGING
    events: |
      $e.metadata.event_type = "PROCESS_LAUNCH"
      $e.target.process.comand_line = /-enc/ nocase
    outcome: |
      $risk_score = 70
    condition: $e
  sysdig:
    status: STAGING
    condition: evt.type = execve and proc.nme = pwsh and proc.cmdline contains "-enc"
    output: Encoded PowerShell (command=%proc.cmdline)`.split('\n');
