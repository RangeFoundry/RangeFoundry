import { screen, within } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { type ReactElement, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { type ListKind, type ListState, RecordList } from '../src/index.ts'
import { render } from './render.tsx'

interface Item {
  id: string
  name: string
  colour: string
}

const items: Item[] = Array.from({ length: 120 }, (_, i) => ({
  id: `i${i + 1}`,
  name: `Item ${i + 1}`,
  colour: i % 2 === 0 ? 'red' : 'blue',
}))
const kind: ListKind<Item> = {
  label: 'Items',
  records: items,
  facets: [{ key: 'colour', label: 'Colour', values: (r) => [r.colour] }],
  sorts: [{ value: 'last', text: 'Last first', compare: (a, b) => Number(b.id.slice(1)) - Number(a.id.slice(1)) }],
  facts: (r) => r.colour,
}

const start: ListState = { query: '', sort: '', page: 1, chosen: {} }

type Change = (state: ListState, typing: boolean) => void

const linkTo = (r: Item) => <a href={`#${r.id}`}>{r.name}</a>

function Owner({ from = start, spy }: { from?: ListState; spy: Change }): ReactElement {
  const [state, setState] = useState(from)
  const change = (next: ListState, typing: boolean) => {
    spy(next, typing)
    setState(next)
  }
  return <RecordList kind={kind} state={state} onChange={change} link={linkTo} />
}

const names = () => screen.getAllByRole('link').map((l) => l.textContent)

describe('RecordList', () => {
  it('shows every row over its pages, with the total', async () => {
    render(<Owner spy={vi.fn<Change>()} />)
    expect(screen.getByText('1 to 50 of 120')).toBeTruthy()
    expect(names()).toHaveLength(50)
    await userEvent.click(screen.getByRole('button', { name: 'Page 3' }))
    expect(screen.getByText('101 to 120 of 120')).toBeTruthy()
    expect(names().at(-1)).toBe('Item 120')
  })

  it('goes to the last page there is when the address names a later one', () => {
    render(<Owner from={{ ...start, page: 99 }} spy={vi.fn<Change>()} />)
    expect(names().at(-1)).toBe('Item 120')
  })

  it('filters, counts what each option leaves, returns to page 1 and clears', async () => {
    const spy = vi.fn<Change>()
    render(<Owner from={{ ...start, page: 2 }} spy={spy} />)
    // the panel of the desktop; the button for the sheet has the same name
    const panel = screen.getByRole('complementary', { name: 'Filters', hidden: true })
    await userEvent.click(within(panel).getByText('Colour'))
    await userEvent.click(within(panel).getByLabelText('red (60)'))
    expect(spy).toHaveBeenLastCalledWith({ ...start, chosen: { colour: ['red'] } }, false)
    expect(screen.getByText('1 to 50 of 60')).toBeTruthy()
    expect(within(panel).getByLabelText('blue (60)')).toBeTruthy()
    await userEvent.click(within(panel).getByText('Clear filters'))
    expect(screen.getByText('1 to 50 of 120')).toBeTruthy()
  })

  it('searches as it is typed, best match first, and says when nothing is left', async () => {
    const spy = vi.fn<Change>()
    render(<Owner spy={spy} />)
    const field = screen.getByRole('textbox', { name: 'Search Items' })
    await userEvent.type(field, 'item 12')
    expect(spy).toHaveBeenLastCalledWith({ ...start, query: 'item 12' }, true)
    expect(names()[0]).toBe('Item 12')
    await userEvent.type(field, ' zz')
    expect(screen.getByText('Nothing matches the search and the filters.')).toBeTruthy()
  })

  it('sorts', async () => {
    render(<Owner spy={vi.fn<Change>()} />)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Order' }), 'last')
    expect(names()[0]).toBe('Item 120')
  })
})
