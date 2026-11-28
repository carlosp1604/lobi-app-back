import { EntitySchema } from 'typeorm'
import { SportsmanProfileRawModel } from '~/src/modules/User/Infrastructure/Entities/Profiles/sportsman-profile.entity'
import { OwnerProfileRawModel } from '~/src/modules/User/Infrastructure/Entities/Profiles/owner-profile.entity'

export interface UserRawModel {
  id: string
  username: string
  name: string
  role: string
  user_upload_id: string | null
  created_at: Date
  updated_at: Date
  deleted_at: Date | null
}

export type UserRawModelWithRelations = UserRawModel &
  Partial<{
    sportsmanProfile: SportsmanProfileRawModel | null
    ownerProfile: OwnerProfileRawModel | null
  }>

export const UserEntity = new EntitySchema<UserRawModelWithRelations>({
  name: 'UserEntity',
  tableName: 'users',
  columns: {
    id: {
      type: 'uuid',
      primary: true,
      nullable: false,
    },
    username: {
      type: String,
      length: 64,
      unique: true,
      nullable: false,
    },
    name: {
      type: String,
      length: 255,
      nullable: false,
    },
    role: {
      type: String,
      length: 32,
      nullable: false,
    },
    user_upload_id: {
      type: 'uuid',
      nullable: true,
    },
    created_at: {
      type: 'timestamptz',
      nullable: false,
    },
    updated_at: {
      type: 'timestamptz',
      nullable: false,
    },
    deleted_at: {
      type: 'timestamptz',
      deleteDate: true,
      nullable: true,
    },
  },
  relations: {
    sportsmanProfile: {
      type: 'one-to-one',
      target: 'SportsmanProfileEntity',
      lazy: false,
      inverseSide: 'user',
      cascade: true,
    },
    ownerProfile: {
      type: 'one-to-one',
      target: 'OwnerProfileEntity',
      lazy: false,
      inverseSide: 'user',
      cascade: true,
    },
  },
})
