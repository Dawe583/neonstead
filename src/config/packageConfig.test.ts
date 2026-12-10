import { describe, expect, it } from 'vitest'
import packageConfig from '../../package.json'

describe('desktop release artifact naming', () => {
  it('uses consistent platform, architecture and version naming for configured targets', () => {
    expect(packageConfig.build.linux.artifactName).toBe('${productName}-${version}-linux-${arch}.${ext}')
    expect(packageConfig.build.win.artifactName).toBe('${productName}-${version}-windows-${arch}-setup.${ext}')
    expect(packageConfig.build.mac.artifactName).toBe('${productName}-${version}-mac-${arch}.${ext}')
  })
})
