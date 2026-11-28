import { CurrentUserReadModel } from '~/src/modules/User/Application/ReadModel/CurrentUserReadModel'
import { DtoTranslatorInterface } from '~/src/modules/Shared/Application/Translator/DtoTranslatorInterface'
import { GetCurrentUserQueryResponseDto } from '~/src/modules/User/Application/GetCurrentUser/GetCurrentUserQueryResponseDto'

export class GetCurrentUserQueryResponseDtoTranslator
  implements DtoTranslatorInterface<CurrentUserReadModel, GetCurrentUserQueryResponseDto>
{
  public translate(data: CurrentUserReadModel): GetCurrentUserQueryResponseDto {
    return {
      id: data.id,
      name: data.name,
      username: data.username,
      role: data.role,
      imageUrl: data.image_url,
    }
  }
}
