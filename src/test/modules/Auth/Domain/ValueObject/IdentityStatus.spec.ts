import { IdentityDomainException } from '~/src/modules/Auth/Domain/IdentityDomainException'
import { IdentityStatus, ValidIdentityStatuses } from '~/src/modules/Auth/Domain/ValueObject/IdentityStatus'

describe('IdentityStatus', () => {
  describe('fromString', () => {
    it.each(Object.values(ValidIdentityStatuses))('should create the status when it is valid: %s', (status) => {
      expect(IdentityStatus.fromString(status).value).toBe(status)
    })

    it.each(['', 'ACTIVE', 'deleted', 'active '])('should throw when the status is not valid: "%s"', (status) => {
      expect(() => IdentityStatus.fromString(status)).toThrow(IdentityDomainException.invalidIdentityStatus(status))
    })
  })

  describe('factories', () => {
    it('should return active', () => {
      expect(IdentityStatus.active().value).toBe(ValidIdentityStatuses.ACTIVE)
    })

    it('should return deactivated', () => {
      expect(IdentityStatus.deactivated().value).toBe(ValidIdentityStatuses.DEACTIVATED)
    })
  })
})
