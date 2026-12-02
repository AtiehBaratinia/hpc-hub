import { ArrowDown, ArrowUp, Clock, Cpu, HardDrive, ListChecks, MemoryStick, Server, Users } from 'lucide-react'

import { t, tn } from '../../i18n'
import { useEnabled } from './monitorBarSetting'
import { duration, level, rate, size, usedOf } from './monitorFormat'
import { MonitorItem } from './MonitorItem'
import { jobText, jobTip, nodeJob } from './nodeJob'
import { useMyJobs } from './useMyJobs'
import { useStats } from './useStats'

export function MonitorBar({ cluster, session, node, shown }: { cluster: string; session: string; node: string
  shown: boolean }) {
  const on = useEnabled()
  const st = useStats(cluster, node, shown && on)
  const job = nodeJob(session, node, useMyJobs(cluster, shown && on && !!node))
  if (!on) return null
  const host = st?.host ?? (node || t('terminals.monitor.loginNode'))
  const mem = st && st.mem_total ? (100 * st.mem_used) / st.mem_total : null
  const nets = st?.nets.join(', ') ?? ''
  return (
    <div className="flex h-6 shrink-0 items-center gap-3.5 overflow-hidden border-t border-line bg-view px-2.5
      font-mono text-xs whitespace-nowrap text-dim tabular-nums">
      <MonitorItem icon={Server} text={host} tip={t('terminals.monitor.host', { host })} />
      {job && <MonitorItem icon={ListChecks} text={jobText(job, duration)} tip={jobTip(job, node, duration)}
        level={job.state === 'ended' ? 'high' : undefined} />}
      <MonitorItem icon={Cpu} text={st?.cpu == null ? '...' : `${Math.round(st.cpu)}%`} level={level(st?.cpu ?? null)}
        tip={st?.cpu == null ? t('terminals.monitor.cpuWaiting')
          : t('terminals.monitor.cpu', { percent: st.cpu.toFixed(1), host })} />
      <MonitorItem icon={MemoryStick} text={st ? usedOf(st.mem_used, st.mem_total) : '...'} level={level(mem)}
        tip={!st ? t('terminals.monitor.memory') : mem === null
          ? t('terminals.monitor.memoryUsed', { used: size(st.mem_used), total: size(st.mem_total) })
          : t('terminals.monitor.memoryPercent', { used: size(st.mem_used), total: size(st.mem_total), percent: Math.round(mem) })} />
      <MonitorItem icon={ArrowUp} text={rate(st?.up ?? null)} tip={nets ? t('terminals.monitor.uploadOn', { rate: rate(st?.up ?? null), nets }) : t('terminals.monitor.upload', { rate: rate(st?.up ?? null) })} />
      <MonitorItem icon={ArrowDown} text={rate(st?.down ?? null)} tip={nets ? t('terminals.monitor.downloadOn', { rate: rate(st?.down ?? null), nets }) : t('terminals.monitor.download', { rate: rate(st?.down ?? null) })} />
      <MonitorItem icon={Clock} text={st ? duration(st.uptime) : '...'} tip={st ? t('terminals.monitor.upFor', { time: duration(st.uptime) }) : t('terminals.monitor.uptime')} />
      <MonitorItem icon={Users} text={st ? String(st.users) : '...'}
        tip={st ? tn('terminals.monitor.signedIn', st.users) : t('terminals.monitor.peopleSignedIn')} />
      {st?.disks.map((d) => (
        <MonitorItem key={d.mount} icon={HardDrive} text={`${d.mount}: ${d.percent}%`} level={level(d.percent)}
          tip={t('terminals.monitor.disk', { mount: d.mount, used: size(d.used), total: size(d.size) })} />
      ))}
    </div>
  )
}
