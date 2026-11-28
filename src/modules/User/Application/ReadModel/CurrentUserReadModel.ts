export interface CurrentUserWithoutImageUrlReadModel {
  id: string
  name: string
  username: string
  role: string
}

export type CurrentUserReadModel = CurrentUserWithoutImageUrlReadModel & { image_url: string | null }
