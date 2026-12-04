import { MoreHorizontal } from 'lucide-react';
import { Menu, MenuItem, MenuTrigger, Popover, Text } from 'react-aria-components';
import { IconButton } from '../IconButton';
import './ActionMenu.css';

export interface ActionMenuItem {
  id: string;
  label: string;
  /** Smaller second line, e.g. a warning or why the item is off. */
  description?: string;
  /** Shows the description as a warning. */
  isWarning?: boolean;
  isDisabled?: boolean;
  onAction: () => void;
}

export interface ActionMenuProps {
  /** Accessible name of the "more" button, e.g. "More for Internet". */
  label: string;
  items: readonly ActionMenuItem[];
}

/** A "more" (⋯) button that opens a short list of actions. */
export function ActionMenu({ label, items }: ActionMenuProps) {
  const disabledKeys = items.filter((item) => item.isDisabled).map((item) => item.id);
  return (
    <MenuTrigger>
      <IconButton label={label} icon={MoreHorizontal} />
      <Popover className="action-menu__popover" placement="bottom end">
        <Menu
          className="action-menu"
          disabledKeys={disabledKeys}
          onAction={(key) => items.find((item) => item.id === key)?.onAction()}
        >
          {items.map((item) => (
            <MenuItem
              key={item.id}
              id={item.id}
              className="action-menu__item"
              textValue={item.label}
            >
              <Text slot="label" className="action-menu__label">
                {item.label}
              </Text>
              {item.description && (
                <Text
                  slot="description"
                  className={`action-menu__description${item.isWarning ? ' action-menu__description--warning' : ''}`}
                >
                  {item.description}
                </Text>
              )}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
