import { UserRole } from '~/src/modules/User/Domain/ValueObject/UserRole'
import { UserName } from '~/src/modules/User/Domain/ValueObject/UserName'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { UserUsername } from '~/src/modules/User/Domain/ValueObject/UserUsername'

export class User {
  public readonly id: Identifier
  public readonly username: UserUsername
  public readonly name: UserName
  public readonly role: UserRole
  public readonly userUploadId: Identifier | null
  public readonly createdAt: Date
  public readonly updatedAt: Date
  public readonly deletedAt: Date | null

  constructor(
    id: Identifier,
    username: UserUsername,
    name: UserName,
    role: UserRole,
    userUploadId: Identifier | null,
    createdAt: Date,
    updatedAt: Date,
    deletedAt: Date | null,
  ) {
    this.id = id
    this.username = username
    this.name = name
    this.role = role
    this.userUploadId = userUploadId
    this.createdAt = createdAt
    this.updatedAt = updatedAt
    this.deletedAt = deletedAt
  }

  public static create(userId: Identifier, username: UserUsername, name: UserName, role: UserRole, now: Date): User {
    return new User(userId, username, name, role, null, now, now, null)
  }

  /**
   * Whether the account can authenticate is decided by the Identity (Auth context). Here a User is only
   * considered active while its profile has not been deleted
   */
  public isActive(): boolean {
    return this.deletedAt === null
  }
}
