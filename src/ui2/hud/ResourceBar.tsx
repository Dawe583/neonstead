import type { HudViewModel } from '../hudViewModel'
import { resourceList } from './hudLogic'
import { Chip, Icon } from './primitives'

export interface ResourceBarProps {
  hud: HudViewModel
}

/** Alloy / circuit / seed / crop chips. Renders a fragment so the parent row controls layout. */
export function ResourceBar({ hud }: ResourceBarProps) {
  return (
    <>
      {resourceList(hud).map(resource => (
        <Chip
          key={resource.key}
          className="n3d-res"
          title={resource.title}
          data-resource={resource.key}
        >
          <Icon name={resource.icon} className="n3d-res__ico" />
          <b>{resource.value}</b> {resource.label}
        </Chip>
      ))}
    </>
  )
}
