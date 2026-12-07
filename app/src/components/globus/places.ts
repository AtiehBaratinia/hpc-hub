import { useEffect, useState } from 'react'

import { t } from '../../i18n'
import { call } from '../../rpc'
import type { Place, Places, ProjectList } from '../../types/projects'
import { placeKind, placeLabel } from '../files/placeWords'
import { noted } from '../report/recent'

const globusPath = (path: string) =>
  path === '~' || path === '~/' ? '' : path.startsWith('~/') ? `/~/${path.slice(2)}` : path

export function usePlaces(cluster: string) {
  const [storage, setStorage] = useState<Place[]>([])
  const [projects, setProjects] = useState<Place[]>([])
  useEffect(() => {
    if (!cluster) return
    setStorage([])
    setProjects([])
    call<Places>('projects.places', { cluster })
      .then((p) => setStorage(p.storage.filter((x) => placeKind(x) !== 'home')))
        .catch(noted('Globus: could not list the places'))
    call<ProjectList>('projects.list')
      .then((l) => setProjects(l.projects.filter((p) => p.cluster === cluster)
        .map((p) => ({ label: p.name, path: p.path }))))
      .catch(noted('Globus: could not list the projects'))
  }, [cluster])
  const fix = (xs: Place[]) => xs.map((x) => ({ ...x, path: globusPath(x.path) }))
  const named = (xs: Place[]) => xs.map((x) => ({ ...x, label: placeLabel(x) }))
  return { places: [{ label: t('clusters.globus.places.home'), path: '' }, ...named(fix(storage))], projects: fix(projects) }
}
