import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn, userEvent, within } from 'storybook/test';
import {
  applyPayCalendarDates,
  previewPayCalendarDates,
  type PayCalendarPreview,
} from '../../data/stores/payCalendarActions';
import { todayPlainDate } from '../../functions/plainDate';
import { PayCalendarPage } from './PayCalendarPage';

const year = Number(todayPlainDate().slice(0, 4)) + 1;
const preview: PayCalendarPreview = {
  year,
  dates: [`${year}-01-01`, `${year}-01-15`],
  today: todayPlainDate(),
  revision: 'storybook-only',
  save: [{ id: 'new', startDate: `${year}-01-15`, endDate: `${year}-01-28` }],
  remove: [],
  skippedDates: [],
  problems: [],
  income: [],
  bills: [],
};

const meta = {
  title: 'Views/PayCalendarPage',
  component: PayCalendarPage,
  args: {
    previewCalendar: fn<typeof previewPayCalendarDates>().mockResolvedValue(preview),
    applyCalendar: fn<typeof applyPayCalendarDates>().mockResolvedValue(undefined),
  },
} satisfies Meta<typeof PayCalendarPage>;
export default meta;
type Story = StoryObj<typeof meta>;

const enterDates: NonNullable<Story['play']> = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  await userEvent.type(canvas.getByLabelText('Paydays'), preview.dates.join('\n'));
};
const reviewDates: NonNullable<Story['play']> = async (context) => {
  await enterDates(context);
  const canvas = within(context.canvasElement);
  await userEvent.click(canvas.getByRole('button', { name: 'Review calendar' }));
};
const saveDates: NonNullable<Story['play']> = async (context) => {
  await reviewDates(context);
  const canvas = within(context.canvasElement);
  await userEvent.click(await canvas.findByRole('button', { name: 'Save reviewed calendar' }));
};

export const Empty: Story = {};
export const ReadyToReview: Story = { play: enterDates };
export const Reviewed: Story = { play: reviewDates };
export const ExistingBudgetProtected: Story = {
  args: {
    previewCalendar: fn<typeof previewPayCalendarDates>().mockResolvedValue({
      ...preview,
      problems: ['The paycheck starting January 15 has an existing budget. Edit it separately.'],
    }),
  },
  play: reviewDates,
};
export const AlreadyMatches: Story = {
  args: {
    previewCalendar: fn<typeof previewPayCalendarDates>().mockResolvedValue({
      ...preview,
      save: [],
    }),
  },
  play: reviewDates,
};
export const Reviewing: Story = {
  args: {
    previewCalendar: fn<typeof previewPayCalendarDates>().mockImplementation(
      () => new Promise<PayCalendarPreview>(() => {}),
    ),
  },
  play: reviewDates,
};
export const Saving: Story = {
  args: {
    applyCalendar: fn<typeof applyPayCalendarDates>().mockImplementation(
      () => new Promise<void>(() => {}),
    ),
  },
  play: saveDates,
};
export const ReviewFailed: Story = {
  args: {
    previewCalendar: fn<typeof previewPayCalendarDates>().mockRejectedValue(
      new Error('Your budget is syncing. Wait for it to finish, then review the calendar again.'),
    ),
  },
  play: reviewDates,
};
export const SaveFailed: Story = {
  args: {
    applyCalendar: fn<typeof applyPayCalendarDates>().mockRejectedValue(
      new Error('Your budget changed after the preview. Review the calendar again.'),
    ),
  },
  play: saveDates,
};
export const SavedLocally: Story = { play: saveDates };
