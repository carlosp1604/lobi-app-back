import { UserRole } from '~/src/modules/User/Domain/ValueObject/UserRole'
import { UserNameMother } from '~/src/test/mothers/UserNameMother'
import { UserUsernameMother } from '~/src/test/mothers/UserUsernameMother'
import { UserRawModelWithRelations } from '~/src/modules/User/Infrastructure/Entities/user.entity'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'

export const makeRawUser = (overrides: Partial<UserRawModelWithRelations> = {}): UserRawModelWithRelations => {
  return {
    id: overrides.id ?? IdentifierMother.valid().value,
    username: overrides.username ?? UserUsernameMother.random().value,
    name: overrides.name ?? UserNameMother.valid().value,
    role: overrides.role ?? UserRole.sportsman().value,
    user_upload_id: overrides.user_upload_id ?? null,
    created_at: overrides.created_at ?? new Date(),
    updated_at: overrides.updated_at ?? new Date(),
    deleted_at: overrides.deleted_at ?? null,
  }
}
