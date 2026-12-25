import { useEffect, useRef } from "react";

import {
  LevaPanel,
  useControls,
  useCreateStore,
} from "leva";

import {
  defaultsOf,
  settingsOf,
} from "../../lib/chat/generationSettings";

// The generation settings of one chat. They are kept while not shown.
export default function ChatSettingsControl({ pane, isShown }) {
  const { chat, engine, setAIState, changeGeneration } = pane;

  // Without its own store, both chats would share the sliders.
  const store = useCreateStore();

  const defaults = defaultsOf(engine);

  // Leva keeps the first function that it gets.
  const changeRef = useRef(changeGeneration);

  useEffect(() => {
    changeRef.current = changeGeneration;
  });

  // Only what the person changes, not what setValues below does.
  const slider = (key, range) => ({
    value: defaults[key],
    ...range,
    transient: false,
    onChange: (value, path, { initial, fromPanel }) => {
      if (fromPanel && !initial) changeRef.current({ [key]: value });
    },
  });

  const [values, setValues] = useControls(
    "Generation",
    () => ({
      max_tokens: slider("max_tokens", {
        min: 512,
        max: defaults.max_tokens,
        step: 64,
      }),

      max_response_tokens: slider("max_response_tokens", {
        min: 128,
        max: 8192,
        step: 64,
      }),

      temperature: slider("temperature", {
        min: 0,
        max: 2,
        step: 0.01,
      }),

      top_p: slider("top_p", {
        min: 0,
        max: 1,
        step: 0.01,
      }),

      top_k: slider("top_k", {
        min: 0,
        max: 100,
        step: 1,
      }),

      frequency_penalty: slider("frequency_penalty", {
        min: -2,
        max: 2,
        step: 0.01,
      }),

      presence_penalty: slider("presence_penalty", {
        min: -2,
        max: 2,
        step: 0.01,
      }),
    }),
    { store },
    [engine?.key]
  );

  // Opening a chat puts its saved numbers on the sliders. Another model
  // picked in the chat starts from that model's defaults.
  useEffect(() => {
    setValues(settingsOf(chat, engine));
  }, [chat?._id, engine?.key]);

  useEffect(() => {
    if (!values) return;

    setAIState((previous) => {
      const next = {
        ...previous,

        max_tokens:
          values.max_tokens,

        max_response_tokens:
          values.max_response_tokens,

        temperature:
          values.temperature,

        top_p:
          values.top_p,

        top_k:
          values.top_k,

        frequency_penalty:
          values.frequency_penalty,

        presence_penalty:
          values.presence_penalty,
      };

      const unchanged =
        previous.max_tokens ===
          next.max_tokens &&
        previous.max_response_tokens ===
          next.max_response_tokens &&
        previous.temperature ===
          next.temperature &&
        previous.top_p ===
          next.top_p &&
        previous.top_k ===
          next.top_k &&
        previous.frequency_penalty ===
          next.frequency_penalty &&
        previous.presence_penalty ===
          next.presence_penalty;

      return unchanged
        ? previous
        : next;
    });
  }, [
    values?.max_tokens,
    values?.max_response_tokens,
    values?.temperature,
    values?.top_p,
    values?.top_k,
    values?.frequency_penalty,
    values?.presence_penalty,
    setAIState,
  ]);

  if (!isShown) return null;

  return (
    <div className="chat-settings-leva">
      <LevaPanel store={store} fill oneLineLabels titleBar={false} />
    </div>
  );
}
