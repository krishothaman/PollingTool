import { useCreateHref } from '../auth/AuthContext'
import { SceneMessage } from '../components/poll/PollScene'
import { ButtonLink } from '../components/ui/Button'

export default function NotFoundPage() {
  const createHref = useCreateHref()
  return (
    <SceneMessage
      title="Nothing out here but hills"
      body="This page doesn't exist. Check the link, or start a poll of your own."
      action={
        <div className="flex flex-wrap justify-center gap-2.5">
          <ButtonLink to="/" variant="ghost">
            Home
          </ButtonLink>
          <ButtonLink to={createHref}>Create a poll</ButtonLink>
        </div>
      }
    />
  )
}
