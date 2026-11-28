/* eslint @typescript-eslint/unbound-method: 0 */
import { mock, mockReset } from 'jest-mock-extended'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'
import { SharedDomainException } from '~/src/modules/Shared/Domain/SharedDomainException'
import { GetCurrentUserQuery } from '~/src/modules/User/Application/GetCurrentUser/GetCurrentUserQuery'
import { GetCurrentUserQueryError } from '~/src/modules/User/Application/GetCurrentUser/GetCurrentUserQueryError'
import { GetCurrentUserQueryHandler } from '~/src/modules/User/Application/GetCurrentUser/GetCurrentUserQueryHandler'
import { CurrentUserFinderInterface } from '~/src/modules/User/Application/GetCurrentUser/CurrentUserFinderInterface'

describe('GetCurrentUserQueryHandler', () => {
  const mockedFinder = mock<CurrentUserFinderInterface>()
  const userId = IdentifierMother.valid()

  beforeEach(() => {
    mockReset(mockedFinder)
  })

  it('should return the translated current user', async () => {
    mockedFinder.findById.mockResolvedValue({
      id: userId.value,
      name: 'Carla',
      username: 'carla.runner',
      role: 'sportsman',
      image_url: null,
    })

    const result = await new GetCurrentUserQueryHandler(mockedFinder).execute(new GetCurrentUserQuery(userId.value))

    expect(mockedFinder.findById).toHaveBeenCalledWith(userId)
    expect(result).toEqual({
      success: true,
      value: { id: userId.value, name: 'Carla', username: 'carla.runner', role: 'sportsman', imageUrl: null },
    })
  })

  it('should return userNotFound when the identity has not completed the onboarding', async () => {
    mockedFinder.findById.mockResolvedValue(null)

    const result = await new GetCurrentUserQueryHandler(mockedFinder).execute(new GetCurrentUserQuery(userId.value))

    expect(result.success).toBe(false)
    expect(result['error']).toStrictEqual(GetCurrentUserQueryError.userNotFound())
  })

  it('should return invalidUserId when the user ID is not valid', async () => {
    const invalidUserId = IdentifierMother.invalid()

    const result = await new GetCurrentUserQueryHandler(mockedFinder).execute(new GetCurrentUserQuery(invalidUserId))

    expect(result.success).toBe(false)
    expect(result['error']).toStrictEqual(
      GetCurrentUserQueryError.invalidUserId(SharedDomainException.invalidIdentifier(invalidUserId).message),
    )
    expect(mockedFinder.findById).not.toHaveBeenCalled()
  })
})
