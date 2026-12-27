/** The page that a link to a discipline or a target of somebody's own opens: what it is, and a button that adds it. */
import { Alert, Button, CopyButton, Group, Stack, Text, Textarea } from '@mantine/core'
import { findById, isOwnDiscipline, isOwnFace, ownTargetFace } from '@rangefoundry/range-catalog'
import { DisciplineRecord, FaceRecord, type RecordLink, useText } from '@rangefoundry/range-ui'
import { addEnglish, enLink } from '@rangefoundry/shotbook-texts'
import { useNavigate } from '@tanstack/react-router'
import { type ReactElement, useEffect, useState } from 'react'
import { useBook } from './book.tsx'
import { CatalogueLoading } from './CatalogueState.tsx'
import { useCatalogue, useTargetFaces } from './catalog.ts'
import { Preview } from './DisciplineDesigner.tsx'
import { draftOf } from './discipline-draft.ts'
import { linkOf, type ReadLink, readLink, withShared } from './entry-link.ts'
import { focusTitle } from './focus-title.ts'
import { isInstalled } from './install-way.ts'
import { listBefore } from './library-address.ts'
import { recordLink } from './library-links.tsx'
import { ownDisciplineRecord } from './own-discipline.ts'
import { useSettings } from './settings.tsx'
import { AnchorLink, NotLoaded, PageHead } from './ui.tsx'

addEnglish(enLink)

type Entry = Exclude<ReadLink, string>

function Head({ title, kind = 'disciplines' }: { title: string; kind?: Entry['kind'] }): ReactElement {
  const t = useText()
  return (
    <PageHead
      title={title}
      back={
        <AnchorLink to="/library" search={listBefore(kind)}>
          {t('nav.library')}
        </AnchorLink>
      }
    />
  )
}

/** Why a link cannot be used. */
const Refused = ({ why }: { why: 'broken' | 'newer' }) => {
  const t = useText()
  return (
    <Alert color="red" variant="outline" p="xs" mb="md" role="alert">
      {t(`link.${why}`)}
    </Alert>
  )
}

/** The field for a link, or for a message with one in it; `why` the one before could not be used. */
function PasteLink({ why }: { why?: 'broken' | 'newer' }): ReactElement {
  const t = useText()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [refused, setRefused] = useState(why)
  const [failed, setFailed] = useState(false)
  const show = async () => {
    try {
      const read = await readLink(text)
      if (typeof read === 'string') setRefused(read)
      else await navigate({ to: '/library/link', search: { code: read.code } })
    } catch (e) {
      console.error(e)
      setFailed(true)
    }
  }
  return (
    <>
      <Head title={t('link.paste')} />
      {refused && <Refused why={refused} />}
      {failed && <NotLoaded>{t('reader.missing')}</NotLoaded>}
      <Stack gap="sm" maw={600} align="flex-start">
        <Textarea
          w="100%"
          label={t('link.field')}
          value={text}
          autosize
          minRows={2}
          maxRows={8}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => {
            setText(e.currentTarget.value)
            setRefused(undefined)
          }}
        />
        <Button disabled={!text.trim()} onClick={() => void show()}>
          {t('link.show')}
        </Button>
      </Stack>
    </>
  )
}

/** The entry as its own page draws it. */
function Drawn({ shared }: { shared: Entry }): ReactElement {
  const t = useText()
  const { display } = useSettings()
  const catalogue = useCatalogue()
  const known = useTargetFaces()
  if (!catalogue || !known) return <CatalogueLoading />
  const { faces: targets = [], disciplines: own = [] } = shared.file
  const theirs = targets.map(ownTargetFace)
  // one here may have the same id
  const faces = [...theirs, ...known.filter((f) => !findById(theirs, f.id))]
  const disciplines = own.map((d) => ownDisciplineRecord(d, targets))
  const [discipline] = disciplines
  const [face] = theirs
  // what is not here yet has no page
  const link: RecordLink = (kind, to) =>
    findById(theirs, to.id) || findById(disciplines, to.id) ? to.name : recordLink(kind, to)
  if (discipline)
    return (
      <>
        <Preview draft={draftOf(discipline, { faces, display, t })} faces={faces} />
        <DisciplineRecord
          discipline={discipline}
          federation={undefined}
          faces={faces}
          display={display}
          link={link}
          disciplines={[...disciplines, ...catalogue.disciplines]}
        />
      </>
    )
  return <>{face && <FaceRecord face={face} federation={undefined} display={display} link={link} />}</>
}

/** Adds the entry, or leads to it when it is here already. */
function AddEntry({ shared }: { shared: Entry }): ReactElement {
  const t = useText()
  const { file, update } = useBook()
  const navigate = useNavigate()
  const { kind } = shared
  const { entry, isHere } = withShared(file, shared)
  const add = () => {
    const next = withShared(file, shared)
    update(() => next.file, { text: t('link.added'), action: t('undo'), focus: focusTitle })
    const { id } = next.entry
    void (kind === 'faces'
      ? navigate({ to: '/library/faces/$faceId', params: { faceId: id }, replace: true })
      : navigate({ to: '/library/disciplines/$disciplineId', params: { disciplineId: id }, replace: true }))
  }
  if (isHere)
    return (
      <Text mb="md">
        {t('link.here')} {recordLink(kind, entry)}
      </Text>
    )
  return (
    <>
      <Text mb="xs">{t(kind === 'faces' ? 'link.face' : 'link.discipline')}</Text>
      <Button mb="md" onClick={add}>
        {t('link.add')}
      </Button>
    </>
  )
}

/** How the link gets into the installed app: on an iPhone that has a storage of its own, and a link opens in the browser. */
function ToApp({ shared }: { shared: Entry }): ReactElement | null {
  const t = useText()
  if (isInstalled()) return null
  const words = { library: t('nav.library'), list: t(`library.${shared.kind}`), button: t('link.paste') }
  return (
    <Group gap="xs" mb="lg">
      <Text size="sm">{t('link.app', words)}</Text>
      <CopyButton value={linkOf(shared.code)}>
        {({ copied, copy }) => (
          <Button className="words-wrap" variant="default" onClick={copy}>
            {t(copied ? 'link.copied' : 'link.copy')}
          </Button>
        )}
      </CopyButton>
    </Group>
  )
}

/** Whether the catalogue has all that `shared` names, and none of its ids stands for something of the catalogue; `unknown` while the catalogue is not there. */
function useFits(shared: Entry | undefined): 'broken' | 'newer' | 'unknown' | undefined {
  const catalogue = useCatalogue()
  const faces = useTargetFaces()
  if (!shared) return undefined
  if (!catalogue || !faces) return 'unknown'
  const { faces: targets = [], disciplines = [] } = shared.file
  const isTaken =
    targets.some(({ id }) => faces.some((f) => f.id === id && !isOwnFace(f))) ||
    disciplines.some(({ id }) => catalogue.disciplines.some((d) => d.id === id && !isOwnDiscipline(d)))
  if (isTaken) return 'broken'
  const isKnown = (id: string) => targets.some((f) => f.id === id) || faces.some((f) => f.id === id && !isOwnFace(f))
  // a target that came into the catalogue later
  return disciplines.every((d) => d.stages.every((s) => isKnown(s.faceId))) ? undefined : 'newer'
}

function Opened({ code }: { code: string }): ReactElement {
  const t = useText()
  const [read, setRead] = useState<ReadLink | 'failed'>()
  useEffect(() => {
    let live = true
    readLink(`code=${code}`).then(
      (r) => live && setRead(r),
      (e: unknown) => {
        console.error(e)
        if (live) setRead('failed')
      },
    )
    return () => {
      live = false
    }
  }, [code])
  const shared = typeof read === 'object' ? read : undefined
  const why = useFits(shared)
  if (read === undefined) return <CatalogueLoading />
  if (read === 'failed')
    return (
      <>
        <Head title={t('link.paste')} />
        <NotLoaded>{t('reader.missing')}</NotLoaded>
      </>
    )
  if (typeof read === 'string') return <PasteLink why={read} />
  if (why === 'unknown')
    return (
      <>
        <Head title={read.entry.name} kind={read.kind} />
        <CatalogueLoading />
      </>
    )
  if (why) return <PasteLink why={why} />
  return (
    <>
      <Head title={read.entry.name} kind={read.kind} />
      <AddEntry shared={read} />
      <ToApp shared={read} />
      <Drawn shared={read} />
    </>
  )
}

/** The page of a shared link that holds `code`; without one there is a field to paste a link. */
export const LinkPage = ({ code }: { code: string | undefined }): ReactElement =>
  code === undefined ? <PasteLink /> : <Opened key={code} code={code} />
