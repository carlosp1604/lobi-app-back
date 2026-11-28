/* eslint @typescript-eslint/unbound-method: 0 */
import { mock, mockReset } from 'jest-mock-extended'
import { TxContext } from '~/src/modules/Shared/Application/TxContext'
import { UnitOfWork } from '~/src/modules/Shared/Application/UnitOfWork'
import { UserNameMother } from '~/src/test/mothers/UserNameMother'
import { UserRoleMother } from '~/src/test/mothers/UserRoleMother'
import { UserUsernameMother } from '~/src/test/mothers/UserUsernameMother'
import { UserTestBuilder } from '~/src/test/modules/User/Domain/UserTestBuilder'
import { ValidUserRoles } from '~/src/modules/User/Domain/ValueObject/UserRole'
import { UserDomainException } from '~/src/modules/User/Domain/UserDomainException'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'
import { ClockServiceInterface } from '~/src/modules/Shared/Domain/ClockServiceInterface'
import { LoggerServiceInterface } from '~/src/modules/Shared/Domain/LoggerServiceInterface'
import { UserRepositoryInterface } from '~/src/modules/User/Domain/UserRepositoryInterface'
import { SharedDomainException } from '~/src/modules/Shared/Domain/SharedDomainException'
import { IdGeneratorServiceInterface } from '~/src/modules/Shared/Domain/IdGeneratorServiceInterface'
import { ProfileRepositoryInterface } from '~/src/modules/User/Domain/Profile/ProfileRepositoryInterface'
import { OwnerProfileTestBuilder } from '~/src/test/modules/User/Domain/Profile/OwnerProfileTestBuilder'
import { SportsmanProfileTestBuilder } from '~/src/test/modules/User/Domain/Profile/SportsmanProfileTestBuilder'
import { CreateUserProfileCommand } from '~/src/modules/User/Application/CreateUserProfile/CreateUserProfileCommand'
import { CreateUserProfileCommandHandler } from '~/src/modules/User/Application/CreateUserProfile/CreateUserProfileCommandHandler'
import {
  CreateUserProfileCommandError,
  CreateUserProfileInputError,
} from '~/src/modules/User/Application/CreateUserProfile/CreateUserProfileCommandError'

describe('CreateUserProfileCommandHandler', () => {
  const mockedUserRepository = mock<UserRepositoryInterface>()
  const mockedProfileRepository = mock<ProfileRepositoryInterface>()
  const mockedClock = mock<ClockServiceInterface>()
  const mockedUnitOfWork = mock<UnitOfWork>()
  const mockedLogger = mock<LoggerServiceInterface>()
  const mockedIdGenerator = mock<IdGeneratorServiceInterface>()

  const now = new Date('2026-11-28T10:00:00.000Z')
  const fakeContext: TxContext = { __opaque_tx_context: true }

  const userId = IdentifierMother.valid()
  const sportsmanProfileId = IdentifierMother.valid()
  const ownerProfileId = IdentifierMother.valid()
  const username = UserUsernameMother.valid()
  const name = UserNameMother.valid()

  let baseCommand: CreateUserProfileCommand

  const buildHandler = () =>
    new CreateUserProfileCommandHandler(
      mockedUserRepository,
      mockedProfileRepository,
      mockedClock,
      mockedUnitOfWork,
      mockedLogger,
      mockedIdGenerator,
    )

  beforeEach(() => {
    mockReset(mockedUserRepository)
    mockReset(mockedProfileRepository)
    mockReset(mockedClock)
    mockReset(mockedUnitOfWork)
    mockReset(mockedLogger)
    mockReset(mockedIdGenerator)

    mockedClock.now.mockReturnValue(now)
    mockedUnitOfWork.runInTransaction.mockImplementation(async (work) => work(fakeContext))
    mockedIdGenerator.generateId.mockReturnValueOnce(sportsmanProfileId.value).mockReturnValueOnce(ownerProfileId.value)

    baseCommand = new CreateUserProfileCommand(userId.value, username.value, name.value, UserRoleMother.sportsman().value)
  })

  const buildExpectedUser = (role = UserRoleMother.sportsman()) =>
    new UserTestBuilder()
      .withId(userId)
      .withUsername(username)
      .withName(name)
      .withRoleUser(role)
      .withUploadId(null)
      .withCreatedAt(now)
      .withUpdatedAt(now)
      .withDeletedAt(null)
      .build()

  const buildExpectedSportsmanProfile = () =>
    new SportsmanProfileTestBuilder()
      .withId(sportsmanProfileId)
      .withUserId(userId)
      .withBio(null)
      .withBirthDate(null)
      .withCreatedAt(now)
      .withUpdatedAt(now)
      .build()

  describe('happy path', () => {
    it('should create the user (with the identity ID) and its sportsman profile', async () => {
      const result = await buildHandler().execute(baseCommand)

      expect(result).toEqual({ success: true, value: undefined })
      expect(mockedUnitOfWork.runInTransaction).toHaveBeenCalledTimes(1)
      expect(mockedUserRepository.save).toHaveBeenCalledWith(buildExpectedUser(), fakeContext)
      expect(mockedProfileRepository.saveSportsmanProfile).toHaveBeenCalledWith(buildExpectedSportsmanProfile(), fakeContext)
      expect(mockedProfileRepository.saveOwnerProfile).not.toHaveBeenCalled()
    })

    it('should also create an owner profile when the requested role is owner', async () => {
      const ownerCommand = new CreateUserProfileCommand(userId.value, username.value, name.value, UserRoleMother.owner().value)

      const result = await buildHandler().execute(ownerCommand)

      const expectedOwnerProfile = new OwnerProfileTestBuilder()
        .withId(ownerProfileId)
        .withUserId(userId)
        .withCompanyName(null)
        .withContactPhone(null)
        .withTaxId(null)
        .withCreatedAt(now)
        .withUpdatedAt(now)
        .build()

      expect(result.success).toBe(true)
      expect(mockedUserRepository.save).toHaveBeenCalledWith(buildExpectedUser(UserRoleMother.owner()), fakeContext)
      expect(mockedProfileRepository.saveOwnerProfile).toHaveBeenCalledWith(expectedOwnerProfile, fakeContext)
    })
  })

  describe('when input is not valid', () => {
    it('should return invalidUserId when the user ID is not valid', async () => {
      const invalidUserId = IdentifierMother.invalid()

      const result = await buildHandler().execute({ ...baseCommand, userId: invalidUserId })

      expect(result.success).toBe(false)
      expect(result['error']).toStrictEqual(
        CreateUserProfileCommandError.invalidUserId(SharedDomainException.invalidIdentifier(invalidUserId).message),
      )
      expect(mockedUnitOfWork.runInTransaction).not.toHaveBeenCalled()
    })

    it('should accumulate every invalid field', async () => {
      const result = await buildHandler().execute({
        ...baseCommand,
        username: UserUsernameMother.invalid(),
        name: UserNameMother.invalid(),
        requestedRole: ValidUserRoles.ADMIN,
      })

      expect(result.success).toBe(false)
      expect(result['error']).toStrictEqual(
        CreateUserProfileCommandError.invalidInput([
          CreateUserProfileInputError.validationError('username', UserDomainException.invalidUsername().message),
          CreateUserProfileInputError.validationError('name', UserDomainException.invalidUserName().message),
          CreateUserProfileInputError.validationError('requestedRole', UserDomainException.userRoleNotSelfAssignable().message),
        ]),
      )
      expect(mockedUnitOfWork.runInTransaction).not.toHaveBeenCalled()
    })
  })

  describe('when uniqueness is violated (ask forgiveness, not permission)', () => {
    it('should return duplicatedData when the repository reports the username is taken', async () => {
      const exception = UserDomainException.usernameAlreadyTaken(username.value)
      mockedUserRepository.save.mockRejectedValue(exception)

      const result = await buildHandler().execute(baseCommand)

      expect(result.success).toBe(false)
      expect(result['error']).toStrictEqual(
        CreateUserProfileCommandError.duplicatedData([CreateUserProfileInputError.conflictError('username', exception.message)]),
      )
      expect(mockedProfileRepository.saveSportsmanProfile).not.toHaveBeenCalled()
      expect(mockedLogger.warn).toHaveBeenCalledWith('User profile creation rejected', {
        userId: userId.value,
        username: username.value,
        reason: 'Username is already taken',
      })
    })

    it('should return userProfileAlreadyExists when the identity already completed the onboarding', async () => {
      const exception = UserDomainException.userAlreadyExists(userId.value)
      mockedUserRepository.save.mockRejectedValue(exception)

      const result = await buildHandler().execute(baseCommand)

      expect(result.success).toBe(false)
      expect(result['error']).toStrictEqual(CreateUserProfileCommandError.userProfileAlreadyExists(exception.message))
    })

    it('should rethrow any unexpected error', async () => {
      const unexpectedError = new Error('Unexpected DB error')
      mockedUserRepository.save.mockRejectedValue(unexpectedError)

      await expect(buildHandler().execute(baseCommand)).rejects.toBe(unexpectedError)
    })
  })
})
