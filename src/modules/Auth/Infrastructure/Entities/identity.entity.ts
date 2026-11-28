import { EntitySchema } from 'typeorm'

export interface IdentityRawModel {
  id: string
  email: string
  status: string
  email_verified_at: Date
  created_at: Date
  updated_at: Date
}

export const IdentityEntity = new EntitySchema<IdentityRawModel>({
  name: 'IdentityEntity',
  tableName: 'identities',
  columns: {
    id: {
      type: 'uuid',
      primary: true,
      nullable: false,
    },
    email: {
      type: 'citext',
      unique: true,
      nullable: false,
    },
    status: {
      type: String,
      length: 32,
      nullable: false,
    },
    email_verified_at: {
      type: 'timestamptz',
      nullable: false,
    },
    created_at: {
      type: 'timestamptz',
      nullable: false,
    },
    updated_at: {
      type: 'timestamptz',
      nullable: false,
    },
  },
})
