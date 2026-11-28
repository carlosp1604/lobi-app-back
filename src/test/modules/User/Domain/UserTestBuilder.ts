import { User } from '~/src/modules/User/Domain/User'
import { UserUsername } from '~/src/modules/User/Domain/ValueObject/UserUsername'
import { UserName } from '~/src/modules/User/Domain/ValueObject/UserName'
import { UserRole } from '~/src/modules/User/Domain/ValueObject/UserRole'
import { Identifier } from '~/src/modules/Shared/Domain/ValueObject/Identifier'
import { UserUsernameMother } from '~/src/test/mothers/UserUsernameMother'
import { UserNameMother } from '~/src/test/mothers/UserNameMother'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'

export class UserTestBuilder {
  private _id = IdentifierMother.valid()
  private _username = UserUsernameMother.random()
  private _name = UserNameMother.valid()
  private _role = UserRole.sportsman()
  private _uploadId: Identifier | null = null
  private _createdAt = new Date()
  private _updatedAt = new Date()
  private _deletedAt: Date | null = null

  withId(userId: Identifier) {
    this._id = userId
    return this
  }

  withUsername(username: UserUsername) {
    this._username = username
    return this
  }

  withName(userName: UserName) {
    this._name = userName
    return this
  }

  withRoleUser(userRole: UserRole) {
    this._role = userRole
    return this
  }

  withUploadId(userUploadId: Identifier | null) {
    this._uploadId = userUploadId
    return this
  }

  withCreatedAt(date: Date) {
    this._createdAt = date
    return this
  }

  withUpdatedAt(date: Date) {
    this._updatedAt = date
    return this
  }

  withDeletedAt(date: Date | null) {
    this._deletedAt = date
    return this
  }

  build(): User {
    return new User(this._id, this._username, this._name, this._role, this._uploadId, this._createdAt, this._updatedAt, this._deletedAt)
  }
}
