import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Grid, KeyValue, Page, Section, Surface, Text } from '../../src/layout';

describe('layout primitives', () => {
  it('gives a page one main landmark and one h1', () => {
    render(
      <Page title="Usage" description="Northwind Labs">
        <Section title="Credits">
          <Surface>
            <Text>44,666</Text>
          </Surface>
        </Section>
      </Page>,
    );
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1, name: 'Usage' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Credits' })).toBeTruthy();
  });

  it('renders key/value pairs as a description list', () => {
    const { container } = render(<KeyValue items={[{ label: 'repo', value: 'northwind/billing' }, { label: 'pr', value: 482 }]} />);
    expect(container.querySelectorAll('dt')).toHaveLength(2);
    expect(container.querySelectorAll('dd')[1].textContent).toBe('482');
  });

  it('collapses grids to one column below the small breakpoint', () => {
    const { container } = render(
      <Grid columns={4}>
        <div />
      </Grid>,
    );
    expect((container.firstChild as HTMLElement).className).toContain('grid-cols-1 sm:grid-cols-2 lg:grid-cols-4');
  });
});
