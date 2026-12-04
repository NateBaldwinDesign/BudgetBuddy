import type { ReactNode } from 'react';
import { Tab, TabList, TabPanel, Tabs as AriaTabs } from 'react-aria-components';
import './Tabs.css';

export interface TabItem {
  id: string;
  label: string;
  content: ReactNode;
}

export interface TabsProps {
  /** Accessible name of the tab list, e.g. "Paycheck views". */
  label: string;
  items: readonly TabItem[];
  selectedId: string;
  onChange: (id: string) => void;
}

/** Side-by-side tabs that switch what's shown below them. Built on React Aria Tabs. */
export function Tabs({ label, items, selectedId, onChange }: TabsProps) {
  return (
    <AriaTabs
      className="tabs"
      selectedKey={selectedId}
      onSelectionChange={(key) => onChange(String(key))}
    >
      <TabList className="tabs__list" aria-label={label}>
        {items.map((item) => (
          <Tab key={item.id} id={item.id} className="tabs__tab">
            {item.label}
          </Tab>
        ))}
      </TabList>
      {items.map((item) => (
        <TabPanel key={item.id} id={item.id} className="tabs__panel">
          {item.content}
        </TabPanel>
      ))}
    </AriaTabs>
  );
}
