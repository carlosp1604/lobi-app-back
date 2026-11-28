import { mock } from 'jest-mock-extended'
import { Activity } from '~/src/modules/Activity/Domain/Activity'
import { ActivityTitle } from '~/src/modules/Activity/Domain/ValueObject/ActivityTitle'
import { ActivityStatus } from '~/src/modules/Activity/Domain/ValueObject/ActivityStatus'
import { ActivityScheduledDate } from '~/src/modules/Activity/Domain/ValueObject/ActivityScheduledDate'
import { ActivityValidatedConfig } from '~/src/modules/Activity/Domain/ValueObject/ActivityValidatedConfig'
import { IntegerNumber } from '~/src/modules/Shared/Domain/ValueObject/Numeric/IntegerNumber'
import { DomainEventName } from '~/src/modules/Shared/Domain/ValueObject/DomainEventName'
import { IdentifierMother } from '~/src/test/mothers/Domain/Shared/IdentifierMother'

describe('Activity', () => {
  const now = new Date('2026-06-01T10:00:00.000Z')
  const scheduledAt = new Date(now.getTime() + 24 * 3600 * 1000)

  const buildOpenActivity = (currentParticipants: number, minCapacity: number, maxCapacity: number) =>
    Activity.reconstitute(
      IdentifierMother.valid(),
      ActivityTitle.fromString('Partido de prueba'),
      null,
      ActivityStatus.open(),
      IdentifierMother.valid(),
      [],
      IdentifierMother.valid(),
      IntegerNumber.create(minCapacity),
      IntegerNumber.create(maxCapacity),
      null,
      null,
      IntegerNumber.create(currentParticipants),
      null,
      mock<ActivityValidatedConfig>(),
      ActivityScheduledDate.fromDate(scheduledAt),
      now,
      now,
    )

  describe('join', () => {
    it('should assign each domain event its own identifier when the activity gets confirmed', () => {
      const activity = buildOpenActivity(1, 2, 10)
      const participantJoinedDomainEventId = IdentifierMother.valid()
      const activityConfirmedDomainEventId = IdentifierMother.valid()

      activity.join(participantJoinedDomainEventId, activityConfirmedDomainEventId, IdentifierMother.valid(), now)

      const events = activity.pullDomainEvents()

      expect(events).toHaveLength(2)

      const participantJoinedEvent = events.find((event) => event.name.equals(DomainEventName.participantJoined()))
      const activityConfirmedEvent = events.find((event) => event.name.equals(DomainEventName.activityConfirmed()))

      expect(participantJoinedEvent!.id.equals(participantJoinedDomainEventId)).toBe(true)
      expect(activityConfirmedEvent!.id.equals(activityConfirmedDomainEventId)).toBe(true)
      expect(activity.status.isConfirmed()).toBe(true)
    })

    it('should only emit the participant joined event when the minimum capacity is not reached', () => {
      const activity = buildOpenActivity(1, 4, 10)
      const participantJoinedDomainEventId = IdentifierMother.valid()

      activity.join(participantJoinedDomainEventId, IdentifierMother.valid(), IdentifierMother.valid(), now)

      const events = activity.pullDomainEvents()

      expect(events).toHaveLength(1)
      expect(events[0].name.equals(DomainEventName.participantJoined())).toBe(true)
      expect(events[0].id.equals(participantJoinedDomainEventId)).toBe(true)
      expect(activity.status.isOpen()).toBe(true)
    })
  })
})
