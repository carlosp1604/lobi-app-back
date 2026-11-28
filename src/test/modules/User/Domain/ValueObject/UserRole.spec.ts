import { UserDomainException } from '~/src/modules/User/Domain/UserDomainException'
import { UserRole, ValidUserRoles } from '~/src/modules/User/Domain/ValueObject/UserRole'
import { UserRoleMother } from '~/src/test/mothers/UserRoleMother'

describe('UserRole', () => {
  describe('fromString', () => {
    it.each(UserRoleMother.VALID_ROLES)('should not throw error when user role is valid: %s', (userRole) => {
      expect(() => UserRole.fromString(String(userRole))).not.toThrow()
    })

    it.each(UserRoleMother.INVALID_ROLES)('should throw error when user role is not valid: %s', (userRole) => {
      expect(() => UserRole.fromString(userRole)).toThrow(UserDomainException.invalidUserRole())
    })
  })

  describe('safeCreate', () => {
    it.each(UserRoleMother.VALID_ROLES)('should return success when user role is valid: %s', (userRole) => {
      const result = UserRole.safeCreate(String(userRole))

      expect(result.success).toBe(true)
    })

    it.each(UserRoleMother.INVALID_ROLES)('should return error when user role is not valid: %s', (userRole) => {
      const result = UserRole.safeCreate(String(userRole))

      expect(result.success).toBe(false)
      expect(result['error']).toStrictEqual(UserDomainException.invalidUserRole())
    })
  })

  describe('safeCreateSelfAssignable', () => {
    it.each([ValidUserRoles.SPORTSMAN, ValidUserRoles.OWNER])(
      'should return success when user role is self-assignable: %s',
      (userRole) => {
        const result = UserRole.safeCreateSelfAssignable(userRole)

        expect(result.success).toBe(true)
        expect(result['value'].value).toBe(userRole)
      },
    )

    it('should return error when user role is admin', () => {
      const result = UserRole.safeCreateSelfAssignable(ValidUserRoles.ADMIN)

      expect(result.success).toBe(false)
      expect(result['error']).toStrictEqual(UserDomainException.userRoleNotSelfAssignable())
    })

    it.each(UserRoleMother.INVALID_ROLES)('should return error when user role is not valid: %s', (userRole) => {
      const result = UserRole.safeCreateSelfAssignable(userRole)

      expect(result.success).toBe(false)
      expect(result['error']).toStrictEqual(UserDomainException.invalidUserRole())
    })
  })

  describe('isSelfAssignable', () => {
    it('should return true for sportsman and owner', () => {
      expect(UserRole.sportsman().isSelfAssignable()).toBe(true)
      expect(UserRole.owner().isSelfAssignable()).toBe(true)
    })

    it('should return false for admin', () => {
      expect(UserRole.fromString(ValidUserRoles.ADMIN).isSelfAssignable()).toBe(false)
    })
  })

  describe('factories', () => {
    it('factory should return sportsman', () => {
      const userRoleValueObject = UserRole.sportsman()

      expect(userRoleValueObject.value).toBe(ValidUserRoles.SPORTSMAN)
    })

    it('factory should return owner', () => {
      const userRoleValueObject = UserRole.owner()

      expect(userRoleValueObject.value).toBe(ValidUserRoles.OWNER)
    })
  })

  it('should store the correct value', () => {
    const userRoleValueObject = UserRole.fromString(ValidUserRoles.OWNER)

    expect(userRoleValueObject.value).toBe(ValidUserRoles.OWNER)
  })
})
