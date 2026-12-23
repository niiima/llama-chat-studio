import styled from "styled-components";

const Select = styled.select`
  appearance: none;

  border: 1px solid var(--app-line);

  border-radius: 7px;

  background: var(--app-raised);

  color: var(--app-text);

  padding: 6px 25px 6px 8px;

  font-size: 0.75rem;

  outline: none;

  cursor: pointer;

  width: 100%;
  max-width: 220px;

  text-overflow: ellipsis;

  color-scheme: dark;

  &:hover {
    border-color: var(--app-line-strong);

    background: var(--app-hover);
  }

  &:focus {
    border-color: var(--app-accent);

    box-shadow: 0 0 0 1px rgba(242, 184, 75, 0.2);
  }

  option {
    background: var(--app-raised);

    color: var(--app-text);
  }
`;

export default Select;
