// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// Accessible building blocks in each phone's own style: Apple's on iPhone and the web, Material 3 on Android. Every
// tappable thing is a Button, IconButton, MenuRow or Choice: it always has an accessibility label, a visible word and a
// 44 pt minimum target (48 pt with the roomy preset), from theme.minTarget.
import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Animated, Modal, PanResponder, Pressable, type PanResponderCallbacks, ScrollView, StyleSheet, Switch, Text, TextInput, View, Platform,
  useWindowDimensions, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import * as ReactNative from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { defaultIconRender, useIconRender, type Icon } from './IconProvider';
import { announce } from './components/_internal/announce';
import { ArcTrack } from './components/_internal/ArcTrack';
import { useTabBarSpace } from './tabBarSpace';
import { useTheme } from './theme';
import { contrast, dialogRadius, iconSize, LABEL_SCALE_CAP, photoShadow, RADIUS, sheetShouldClose, SPACE, STAMP_MARK, type TextStyleName } from './tokens';
import { FOCUS, STATE, switchColors } from './tokensExtra';
import { clampAspect, mosaicShape, mosaicTiles } from './mosaic';
import { useTypingField } from './typing';

const CLEAR = 'transparent';

/** QA-R21: react-native-web's `unstable_createElement`, read at runtime. It exists only when 'react-native' is
 *  react-native-web (web builds); phones and the plain test renderer have none, so the Button keeps its Pressable there. */
type WebCreateElement = (component: React.ComponentType<Record<string, unknown>>, props: Record<string, unknown>) => React.ReactElement;
const webCreateElement = (ReactNative as unknown as { unstable_createElement?: WebCreateElement }).unstable_createElement;

/** The element a softDisabled web Button renders (QA-R21): a native <button type="button">, so the browser gives it
 *  focus and Enter/Space for free. react-native-web's createElement gets it as a function, not the string 'button', so
 *  it keeps aria-disabled="true" without adding the native `disabled` attribute (which would drop focus and the click),
 *  still resolves styles to classes and testID to data-testid. A role other than button (a link) is kept; role button
 *  is the element's own. */
function WebSoftButton({ role, ...rest }: Record<string, unknown>) {
  return React.createElement('button', { ...rest, ...(role != null && role !== 'button' ? { role } : null), type: 'button' });
}
/** Hands its props (ref included) to react-native-web's createElement with WebSoftButton. Only rendered when it exists. */
function WebSoftHost(props: Record<string, unknown>) {
  return webCreateElement ? webCreateElement(WebSoftButton, props) : null;
}

/** The pressed look (CS-1..3): iPhone and the web dim to STATE.pressedOpacity while pressed; Android shows its ripple
 *  only (opacity stays 1). Nothing shows while the control is disabled, busy or waiting. */
export function pressedStyle(os: string, pressed: boolean, off?: { disabled?: boolean; busy?: boolean; waiting?: boolean }): { opacity: number } {
  const inert = !!(off?.disabled || off?.busy || off?.waiting);
  return { opacity: pressed && os !== 'android' && !inert ? STATE.pressedOpacity : 1 };
}

/** The web focus ring for a pressable (CS-12): the same FOCUS.width at rest and focused, so focusing never shifts the
 *  words; clear (or `rest`, the control's own edge) when not focused. Empty on phones, which keep their own focus look.
 *  Spread `handlers` on the Pressable. */
function useRing(onAccent = false, rest: string = CLEAR) {
  const { os, extras } = useTheme();
  const [focused, setFocused] = useState(false);
  const style: ViewStyle | null = os === 'web' ? { borderWidth: FOCUS.width, borderColor: focused ? (onAccent ? extras.focusRingOnAccent : extras.focusRing) : rest } : null;
  return { style, handlers: { onFocus: () => setFocused(true), onBlur: () => setFocused(false) } };
}
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants', 'aria-hidden': true } as const;

/** The base icon sizes (before the text-size scale) of the control icons; a busy spinner takes the same box as the icon it replaces. */
const ICON_BUTTON = 28;
const ICON_ROW = 26;

/** A busy spinner in a box the size of the icon it replaces (`size` is the icon's base size, scaled like `SystemIcon`). */
function SpinBox({ size, color }: { size: number; color: string }) {
  const { fontScale } = useWindowDimensions();
  const box = iconSize(size, fontScale);
  return <View style={[styles.spinBox, { width: box, height: box }]}><ActivityIndicator color={color} /></View>;
}

/** A system symbol (decorative, hidden from screen readers), drawn by the default renderer or the IconProvider's. */
export function SystemIcon({ icon, color, size = 22 }: { icon: Icon; color: string; size?: number }) {
  const { os } = useTheme();
  const custom = useIconRender();
  // Symbols grow with the phone's text size, like the words beside them (up to LABEL_SCALE_CAP).
  const { fontScale } = useWindowDimensions();
  const opts = { color, size: iconSize(size, fontScale) };
  // The default drawing is hidden here; a product's own renderer is trusted to draw decoratively (the words beside the
  // icon, and the control's label, carry the meaning).
  return custom ? <>{custom(icon, opts)}</> : <View {...hidden}>{defaultIconRender(os)(icon, opts)}</View>;
}

/** Txt's color, separate from its style: a muted body is body + tone="muted". */
export type TxtTone = 'ink' | 'muted' | 'accent' | 'danger';

export function Txt({ variant = 'body', tone = 'ink', emphasized, level, style, children, role, testID, numberOfLines, ellipsizeMode, selectable, label, state }: {
  selectable?: boolean;
  /** Where a clipped line gives way (with numberOfLines). */
  ellipsizeMode?: 'head' | 'middle' | 'tail' | 'clip';
  /** What a screen reader says, when it must be the words exactly (a heading built from parts). Defaults to the text. */
  label?: string;
  /** Screen reader state on the text itself (a selected row's title). */
  state?: { selected?: boolean };
  /** One of the named text styles (TYPE). */
  variant?: TextStyleName; tone?: TxtTone; emphasized?: boolean;
  /** A header's level when it is not the style's own. */
  level?: 1 | 2;
  style?: StyleProp<TextStyle>; children?: ReactNode; role?: 'header' | 'alert' | 'text'; testID?: string; numberOfLines?: number;
}) {
  const { c, text } = useTheme();
  const color = { ink: c.ink, muted: c.muted, accent: c.accent, danger: c.dangerText }[tone];
  return (
    <Text
      selectable={selectable}
      accessibilityRole={role === 'text' ? undefined : role}
      // One level-1 heading per screen (the page title, largeTitle or title1); every other heading is level 2, so a
      // screen reader's heading list reads like an outline.
      {...(role === 'header' ? { 'aria-level': level ?? (variant === 'largeTitle' || variant === 'title1' ? 1 : 2) } : {})}
      accessibilityLabel={label}
      accessibilityState={state}
      testID={testID}
      numberOfLines={numberOfLines}
      ellipsizeMode={ellipsizeMode}
      style={[text(variant, emphasized), { color }, style]}
    >
      {children}
    </Text>
  );
}

/** primary (filled accent) and danger (filled red) are for the few deliberate big buttons. tinted is the small accent
 *  capsule for a screen's main tap word; secondary the grey capsule; quiet a text button or link. Every one stays 44 pt
 *  tall to tap. */
export type ButtonVariant = 'primary' | 'secondary' | 'tinted' | 'danger' | 'quiet';

/** WCAG 2.5.3 label in name: the spoken name always contains the visible words. A label that already contains them (any
 *  case) is kept; otherwise the visible words are the name. */
const labelInName = (label: string, words: unknown): string =>
  typeof words === 'string' && !label.toLowerCase().includes(words.trim().toLowerCase()) ? words : label;

export function Button({ label, text, onPress, variant = 'primary', disabled, softDisabled, style, selected, testID, busy, role = 'button', icon, ink }: {
  /** A quiet button in the words' own color, for secondary tools (the accent is saved for the one main tap word). */
  ink?: boolean;
  /** What a screen reader says. Required: no unlabeled targets. When `text` is a string the label does not contain, the name is `text` (label in name). */
  label: string;
  /** Visible words; defaults to the label. */
  text?: ReactNode;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Looks and reads as off, but a tap still reaches onPress so the screen can say why ("Pick one above first."). */
  softDisabled?: boolean;
  selected?: boolean;
  busy?: boolean;
  /** A system symbol shown before the words, never instead of them. */
  icon?: Icon;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  role?: 'button' | 'link';
}) {
  const { c, os, text: type, minTarget } = useTheme();
  const material = os === 'android';
  // iPhone: filled, grey (tinted fill) and plain buttons. Android: filled, outlined and text buttons.
  // A waiting button is solid grey with readable words, never a see-through one.
  const waiting = !!disabled || !!softDisabled;
  const bg = waiting && variant !== 'quiet' ? c.fill : { primary: c.accent, secondary: material ? CLEAR : c.fill, tinted: c.accentSoft, danger: c.danger, quiet: CLEAR }[variant];
  const fg = waiting ? c.muted : { primary: c.accentInk, secondary: c.ink, tinted: c.accent, danger: c.onDanger, quiet: ink ? c.ink : c.accent }[variant];
  const border = variant === 'secondary' && material ? c.muted : bg;
  const words = text ?? label;
  const ring = useRing(variant === 'primary' || variant === 'danger', selected ? c.accent : border);
  // WCAG 2.5.3 label in name: the name always contains the visible words; a longer label that contains them is kept.
  const name = labelInName(label, text);
  // QA-R12: softDisabled on the web is aria-disabled="true" on a button that stays focusable and still takes the tap.
  // react-native-web's Pressable overwrites a passed aria-disabled with its own `disabled`, and its accessibilityDisabled
  // route also sets the native disabled attribute (no focus, no click), so the attribute is set on the DOM node itself.
  // A hard `disabled` or `busy` button already gets aria-disabled from the Pressable. Phones keep accessibilityState.
  // Synced after React's own DOM update, never in a cleanup: a cleanup runs after React has written a hard disabled's
  // aria-disabled and would strip it.
  const node = useRef<unknown>(null);
  const hard = !!disabled || !!busy;
  const softOnly = os === 'web' && !!softDisabled && !hard;
  useEffect(() => {
    const el = node.current as { setAttribute?: (k: string, v: string) => void; removeAttribute?: (k: string) => void } | null;
    if (os !== 'web' || !el?.setAttribute) return;
    if (softOnly) el.setAttribute('aria-disabled', 'true');
    else if (!hard) el.removeAttribute?.('aria-disabled');
  }, [os, softOnly, hard]);
  // QA-R21: on the web a softDisabled Button is its own element (below), so turning softDisabled off or on replaces the
  // node. If the button had keyboard focus, put it back on the new node, so focus never drops to the page.
  const softRoute = softOnly && !!webCreateElement;
  const hasFocus = useRef(false);
  const lastRoute = useRef(softRoute);
  const focusHandlers = {
    onFocus: () => { hasFocus.current = true; ring.handlers.onFocus(); },
    onBlur: (e?: { target?: unknown }) => {
      // A focused node that React is removing may report a blur on its way out; that is not the person leaving.
      if ((e?.target as { isConnected?: boolean } | undefined)?.isConnected === false) return;
      hasFocus.current = false;
      ring.handlers.onBlur();
    },
  };
  useLayoutEffect(() => {
    if (lastRoute.current === softRoute) return;
    lastRoute.current = softRoute;
    const el = node.current as { focus?: () => void; ownerDocument?: { activeElement?: unknown } } | null;
    if (hasFocus.current && el?.focus && el.ownerDocument?.activeElement !== el) el.focus();
  }, [softRoute]);
  const look = (pressed: boolean): StyleProp<ViewStyle> => [
    styles.btn,
    { minHeight: minTarget, minWidth: minTarget },
    variant === 'tinted' ? styles.capsule : null,
    { backgroundColor: bg, borderColor: border, ...pressedStyle(os, pressed, { waiting: waiting || !!busy }) },
    selected ? { borderColor: c.accent, borderWidth: 2, backgroundColor: c.accentSoft } : null,
    ring.style,
    style,
  ];
  const content = (
    <>
      {busy ? <ActivityIndicator color={fg} /> : null}
      {icon && !busy ? <SystemIcon icon={icon} color={selected ? c.accent : fg} /> : null}
      {typeof words === 'string' ? (
        <Text style={[type('headline'), styles.center, { color: selected ? c.ink : fg }]}>{words}</Text>
      ) : (
        words
      )}
    </>
  );
  // QA-R21 (Chase, Dec 19: "use a different element, don't patch react-native-web"): on the web a softDisabled Button
  // renders WebSoftButton, so aria-disabled is in the element React renders, server HTML and static exports included,
  // not added by the effect above after commit. Same look as the Pressable (View's reset, the pointer cursor, then the
  // Button's own styles; a waiting button never shows the pressed look). Hard disabled and busy keep the Pressable.
  if (softRoute) {
    return (
      <WebSoftHost
        ref={node as never}
        aria-label={name}
        aria-disabled
        {...(role === 'link' ? { role } : null)}
        {...(role === 'button' && selected !== undefined ? { 'aria-pressed': selected } : null)}
        tabIndex={0}
        testID={testID}
        onClick={() => onPress()}
        {...focusHandlers}
        style={[webStyles.view$raw, webStyles.active, look(false)]}
      >
        {content}
      </WebSoftHost>
    );
  }
  return (
    <Pressable
      {...(os === 'web' ? { ref: node as never } : null)}
      accessibilityRole={role}
      accessibilityLabel={name}
      accessibilityState={{ disabled: waiting, selected: !!selected, busy: !!busy }}
      // QA-R8-7: react-native-web drops accessibilityState, so on the web busy is said with aria-busy (only while busy), and a
      // `selected` that was given is said with aria-pressed (aria-selected is not allowed on a button; a link gets neither).
      // Phones keep accessibilityState.
      {...(os === 'web' ? { ...(busy ? { 'aria-busy': true } : null), ...(role === 'button' && selected !== undefined ? { 'aria-pressed': selected } : null) } : null)}
      // undefined, not false: Pressable copies a boolean `disabled` over accessibilityState and would undo softDisabled
      disabled={disabled || busy || undefined}
      onPress={onPress}
      testID={testID}
      android_ripple={{ color: c.line }}
      {...focusHandlers}
      style={({ pressed }) => look(pressed)}
    >
      {content}
    </Pressable>
  );
}

/** A compact toolbar button for common actions: the icon over a short word, like a tab. Never icon-only; the word stays
 *  17 pt or more and the target 44 pt. */
export function IconButton({ label, text, icon, onPress, testID, disabled, busy }: { label: string; text: string; icon: Icon; onPress: () => void; testID?: string; disabled?: boolean; busy?: boolean }) {
  const { c, os, text: type, minTarget, extras } = useTheme();
  const off = !!disabled || !!busy;
  const ink = disabled ? extras.disabledInk : c.ink;
  const ring = useRing();
  return (
    <Pressable
      accessibilityRole="button"
      // WCAG 2.5.3 label in name, the same guard as Button: the name always contains the visible word.
      accessibilityLabel={labelInName(label, text)}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      // QA-R8-7: react-native-web drops accessibilityState, so on the web busy is said with aria-busy. Phones keep accessibilityState.
      {...(os === 'web' && busy ? { 'aria-busy': true } : null)}
      disabled={off || undefined}
      {...ring.handlers}
      accessibilityShowsLargeContentViewer
      accessibilityLargeContentTitle={text}
      onPress={onPress}
      testID={testID}
      android_ripple={{ color: c.line, borderless: true }}
      style={({ pressed }) => [styles.iconBtn, { minHeight: minTarget + 12, minWidth: minTarget + 12, ...pressedStyle(os, pressed, { disabled, busy }) }, ring.style]}
    >
      {busy ? <SpinBox size={ICON_BUTTON} color={c.ink} /> : <SystemIcon icon={icon} color={ink} size={ICON_BUTTON} />}
      {/* A toolbar word stops growing at 1.5x so the row still fits at the largest text size. */}
      <Text maxFontSizeMultiplier={LABEL_SCALE_CAP} style={[type('body'), { color: ink }]}>{text}</Text>
    </Pressable>
  );
}

const CHEVRON: Icon = { sf: 'chevron.forward', md: 'chevron_right' };

/** A big list row: icon, word, an optional accent count ("2 new") and/or a value in words ("English"), and a chevron;
 *  the whole row is one 44 pt+ target. The screen reader hears the word, then the count and value ("Messages, 2 new"). */
export function MenuRow({ text, icon, count, value, onPress, testID, disabled, busy }: { text: string; icon: Icon; count?: string | null; value?: string | null; onPress: () => void; testID?: string; disabled?: boolean; busy?: boolean }) {
  const { c, os, text: type, minTarget, extras } = useTheme();
  const off = !!disabled || !!busy;
  const ink = disabled ? extras.disabledInk : c.ink;
  const extra = [count, value].filter(Boolean).join(', ');
  const ring = useRing();
  return (
    <Pressable
      {...ring.handlers}
      accessibilityRole="button"
      accessibilityLabel={extra ? `${text}, ${extra}` : text}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      // QA-R11: react-native-web drops accessibilityState, so on the web busy is said with aria-busy (only while busy).
      // Phones keep accessibilityState.
      {...(os === 'web' && busy ? { 'aria-busy': true } : null)}
      disabled={off || undefined}
      onPress={onPress}
      testID={testID}
      android_ripple={{ color: c.line }}
      style={({ pressed }) => [styles.menuRow, { minHeight: minTarget + 12, minWidth: minTarget, ...pressedStyle(os, pressed, { disabled, busy }) }, ring.style]}
    >
      {busy ? <SpinBox size={ICON_ROW} color={c.ink} /> : <SystemIcon icon={icon} color={ink} size={ICON_ROW} />}
      <Text style={[type('body'), styles.grow, { color: ink }]}>{text}</Text>
      {count ? <Text style={[type('headline'), { color: disabled ? c.muted : c.accent }]}>{count}</Text> : null}
      {value ? <Text style={[type('body'), { color: c.muted }]}>{value}</Text> : null}
      <SystemIcon icon={CHEVRON} color={c.muted} size={18} />
    </Pressable>
  );
}

export type BadgeProps = {
  /** Shown as a number; 0, negative, not-a-number or infinite shows the label as a word instead (a fraction rounds down). Over 99 it reads "99+". */
  count?: number;
  /** The visible word when there is no number, and the spoken name after the number. Required: without it nothing renders. */
  label?: string;
  tone?: 'accent' | 'neutral' | 'danger';
  testID?: string;
};

/** What a badge shows: a number (a pill), its label as a word (no number) or nothing. A badge always has a label, so one
 *  without a label is never shown. `spoken` is the number then the label when a number shows, else the label. */
function badgeSpec({ count, label }: BadgeProps): { shown: string | null; label: string; spoken: string } | null {
  if (!label) return null;
  const n = typeof count === 'number' && Number.isFinite(count) ? Math.floor(count) : 0;
  const shown = n > 0 ? (n > 99 ? '99+' : String(n)) : null;
  return { shown, label, spoken: shown === null ? label : `${shown}, ${label}` };
}

/** A small count pill ("2", "99+") or, with no number, a pill with its label word: something is new. Not a control.
 *  A screen reader says the number then the label; the number or the word is always the cue, never colour alone. */
export function Badge(props: BadgeProps) {
  const { tone = 'accent', testID } = props;
  const { c, text: type } = useTheme();
  const spec = badgeSpec(props);
  if (!spec) return null;
  const fill = { accent: c.accent, neutral: c.ink, danger: c.danger }[tone];
  const ink = { accent: c.accentInk, neutral: c.bg, danger: c.onDanger }[tone];
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={spec.spoken}
      testID={testID}
      style={[styles.badge, { backgroundColor: fill }, tone === 'danger' && styles.ring, tone === 'danger' && { borderColor: c.bg }]}
    >
      <Text maxFontSizeMultiplier={LABEL_SCALE_CAP} style={[type('caption1', true), styles.center, { color: ink }]}>{spec.shown ?? spec.label}</Text>
    </View>
  );
}

const spaceKey = (gap: keyof typeof SPACE): keyof typeof SPACE => (Object.prototype.hasOwnProperty.call(SPACE, gap) ? gap : 'md');

/** Children side by side with a SPACE-token gap. Start to end with flexDirection row, so it flips in right-to-left. No
 *  role of its own. An unknown gap falls back to "md". */
export function Row({ gap = 'md', align, justify, wrap, children, testID }: {
  gap?: keyof typeof SPACE; align?: ViewStyle['alignItems']; justify?: ViewStyle['justifyContent']; wrap?: boolean; children?: ReactNode; testID?: string;
}) {
  return (
    <View testID={testID} style={[styles.row, { gap: SPACE[spaceKey(gap)] }, align ? { alignItems: align } : null, justify ? { justifyContent: justify } : null, wrap ? styles.wrap : null]}>
      {children}
    </View>
  );
}

/** Children one under the other with a SPACE-token gap. No role of its own. An unknown gap falls back to "md". */
export function Stack({ gap = 'md', align, children, testID }: { gap?: keyof typeof SPACE; align?: ViewStyle['alignItems']; children?: ReactNode; testID?: string }) {
  return <View testID={testID} style={[{ gap: SPACE[spaceKey(gap)] }, align ? { alignItems: align } : null]}>{children}</View>;
}

const CHECK: Icon = { sf: 'checkmark', md: 'check' };

/** A list row: a leading icon or node, the title (body), a muted subtitle and value, an optional Badge and a chevron.
 *  With `onPress` it is one button (44 pt, 48 in the roomy preset) named "title, subtitle, value, badge name"; without it,
 *  plain text, each part its own screen reader stop. Only a pressable row forces the minimum height. The separator line is MenuLine's job. Words wrap, never clip. The chevron defaults on only when the row
 *  can be pressed. `selected` is spoken on the title and also shown with a check and a tint. */
export function ListRow({ title, subtitle, leading, value, badge, chevron, onPress, selected, testID, disabled }: {
  title: string; subtitle?: string; leading?: Icon | ReactNode; value?: string; badge?: BadgeProps; chevron?: boolean; onPress?: () => void; selected?: boolean; testID?: string;
  /** Can't be tapped: muted words on the disabled fill, nothing on press. Only a row with `onPress` can be disabled. */
  disabled?: boolean;
}) {
  const { c, os, minTarget, extras } = useTheme();
  const off = !!disabled && !!onPress;
  const dim = off ? c.muted : undefined;
  const ring = useRing();
  const spec = badge ? badgeSpec(badge) : null;
  const name = [title, subtitle, value, spec?.spoken].filter(Boolean).join(', ');
  const isIcon = !!leading && typeof leading === 'object' && 'sf' in leading && 'md' in leading;
  const showChevron = chevron ?? !!onPress;
  const minHeight = minTarget;
  const textTone = selected && contrast(c.muted, c.accentSoft) < 4.5 ? 'ink' : 'muted';
  const body = (
    <>
      {leading ? (isIcon ? <SystemIcon icon={leading as Icon} color={off ? c.muted : c.ink} size={26} /> : leading) : null}
      <View style={styles.rowWords}>
        <Txt style={dim ? { color: dim } : undefined} state={selected === undefined ? undefined : { selected }}>{title}</Txt>
        {subtitle ? <Txt tone={textTone}>{subtitle}</Txt> : null}
      </View>
      {value ? <Txt tone={textTone} style={styles.rowValue}>{value}</Txt> : null}
      {badge ? <Badge {...badge} /> : null}
      {selected ? <SystemIcon icon={CHECK} color={c.accent} size={20} /> : null}
      {showChevron ? <SystemIcon icon={CHEVRON} color={c.muted} size={18} /> : null}
    </>
  );
  const look = [styles.listRow, { minHeight }, off ? { backgroundColor: extras.disabledFill } : selected ? { backgroundColor: c.accentSoft } : null];
  if (!onPress) {
    // QA-R14: a static row is not a control and has no listbox parent, so no selected attribute fits; on the web a selected
    // row says aria-current="true" (the current item of a set, a global state allowed on any element). Phones keep the
    // title's selected state.
    return (
      <View testID={testID} {...(os === 'web' && selected ? { 'aria-current': true } : null)} style={[styles.listRow, selected ? { backgroundColor: c.accentSoft } : null]}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={off ? { ...(selected === undefined ? {} : { selected }), disabled: true } : selected === undefined ? undefined : { selected }}
      // QA-R10: react-native-web drops accessibilityState (on the row and on the title), so on the web a `selected` that was
      // given is said on the row's button with aria-pressed (aria-selected is not allowed on a button). Phones keep accessibilityState.
      {...(os === 'web' && selected !== undefined ? { 'aria-pressed': selected } : null)}
      disabled={off || undefined}
      focusable={off ? false : undefined}
      {...ring.handlers}
      onPress={onPress}
      testID={testID}
      android_ripple={{ color: c.line }}
      style={({ pressed }) => [...look, pressedStyle(os, pressed, { disabled: off }), ring.style]}
    >
      {body}
    </Pressable>
  );
}

/** A screen's title: Apple's large title with an optional muted subtitle, or, when `folded` (the screen has scrolled),
 *  a compact bar with the title in headline style on a solid page background. The title is the one level-1 header in
 *  both states. Folding crossfades the title in (never below half opacity), unless the phone's Reduce Motion is on. */
export function ScreenHeader({ title, subtitle, folded = false, testID }: { title: string; subtitle?: string; folded?: boolean; testID?: string }) {
  const { c, reduceMotion, minTarget } = useTheme();
  const [fade] = useState(() => new Animated.Value(1));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduceMotion) { fade.setValue(1); return; }
    fade.setValue(0.5);
    Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [folded, reduceMotion, fade]);
  return (
    <View testID={testID} style={folded ? [styles.headerBar, { minHeight: minTarget, backgroundColor: c.bg }] : styles.headerLarge}>
      <Animated.View style={{ opacity: fade }}>
        <Txt variant={folded ? 'headline' : 'largeTitle'} role="header" level={1}>{title}</Txt>
        {!folded && subtitle ? <Txt tone="muted">{subtitle}</Txt> : null}
      </Animated.View>
    </View>
  );
}

const BACK: Icon = { sf: 'chevron.backward', md: 'arrow_back' };

/** A back button, top left above the title: a chevron and the place's word ("< Settings") as a plain text button, 44 pt
 *  tall (48 pt in the roomy preset). The screen reader hears "Back to Settings": a labeled way back, no swipe needed. */
export function BackButton({ to, onPress, label, ink, style }: {
  to: string; onPress: () => void;
  /** Spoken name, when not "Back to <to>". */
  label?: string;
  /** Draw in the words' own colour, where the screen's one accent belongs to another button. */
  ink?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { c, os, text: type, minTarget } = useTheme();
  const color = ink ? c.ink : c.accent;
  const ring = useRing();
  return (
    <Pressable
      {...ring.handlers}
      accessibilityRole="button"
      accessibilityLabel={label ?? `Back to ${to}`}
      onPress={onPress}
      android_ripple={{ color: c.line }}
      style={({ pressed }) => [styles.back, { minHeight: minTarget, minWidth: minTarget, ...pressedStyle(os, pressed) }, ring.style, style]}
    >
      <SystemIcon icon={BACK} color={color} />
      <Text style={[type('body'), { color }]}>{to}</Text>
    </Pressable>
  );
}

/** The line between two MenuRows, inset to start where the words start (after the 26 pt icon and its 14 pt gap), like
 *  the phone's own Settings lists. Never full width. */
export function MenuLine() {
  const { c } = useTheme();
  const { fontScale } = useWindowDimensions(); // the icon grows with the text size, so the inset does too
  return <View testID="menu-line" style={[styles.menuLine, { marginLeft: iconSize(26, fontScale) + 14, backgroundColor: c.line }]} />;
}

const plural = (n: number, [one, many]: readonly [string, string]) => `${n} ${n === 1 ? one : many}`;
/** A whole number above 0, or 0 for anything else (NaN, Infinity, negative, under 1): the same rule as a Tabs badge. */
const wholeAbove0 = (n: number) => (Number.isFinite(n) && Math.floor(n) > 0 ? Math.floor(n) : 0);
const initialOf = (name: string) => (name.trim().split(/\s+/).pop() ?? '?').charAt(0).toUpperCase() || '?';
/** On the web a word wider than its box would spill out; phones already break it. */
const breakLongWords = (Platform.OS === 'web' ? { overflowWrap: 'anywhere' } : {}) as TextStyle;

/** One choosable tile for a group of people: a pill of up to 3 avatars (initials), the group's whole name and its
 *  count in words. Picked is an accent edge, a tint and a check, and is also in its spoken name ("..., picked"). */
export function AvatarTile({ name, count, avatars, picked, onPress, across, unit = ['person', 'people'] }: {
  name: string; count: number; avatars: string[]; picked: boolean; onPress: () => void;
  /** How many tiles share a row (sets the width). */
  across: number;
  /** The count's word, singular and plural. */
  unit?: readonly [string, string];
}) {
  const { c, os, roomy, highContrast, text: type, minTarget } = useTheme();
  const edge = picked ? 3 : 2;
  // The initial is text: ink on the fill, or on the surface or page when the fill is too close to ink (high contrast).
  const need = highContrast ? 7 : 4.5;
  const disc = [c.fill, c.surface, c.bg].find((d) => contrast(c.ink, d) >= need) ?? c.bg;
  const ring = picked ? c.accentSoft : c.bg; // the dots and tick sit on the tile's own fill
  // Only a whole count above 0 is drawn and spoken; anything else (NaN, -1, 0) leaves the count out.
  const shown = wholeAbove0(count);
  const words = shown ? plural(shown, unit) : null;
  // Fewer than 1 across (0, negative, not a number) is one tile to the row, never an Infinity or NaN width.
  const perRow = wholeAbove0(across) || 1;
  const focus = useRing();
  return (
    <View style={{ width: `${(100 / perRow).toFixed(3)}%` as `${number}%` }}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[name, words, picked ? 'picked' : 'not picked'].filter(Boolean).join(', ')}
      {...(os === 'web' ? { 'aria-pressed': picked } : { accessibilityState: { selected: picked } })}
      {...focus.handlers}
      onPress={onPress}
      android_ripple={{ color: c.line }}
      style={({ pressed }) => [styles.tile, { minHeight: minTarget, minWidth: minTarget, ...pressedStyle(os, pressed) }, focus.style]}
    >
      <View style={[styles.tileRing, { borderWidth: edge, borderColor: picked ? c.accent : c.tabLine, backgroundColor: picked ? c.accentSoft : c.bg, paddingVertical: 12 - edge }]}>
        <View style={styles.tileStack}>
          {avatars.slice(0, 3).map((a, i) => (
            <View key={`${a}-${i}`} testID="tile-dot" style={[styles.tileDot, i ? styles.tileOverlap : null, { backgroundColor: disc, borderColor: ring }]}>
              <Text maxFontSizeMultiplier={LABEL_SCALE_CAP} style={[type('headline'), { color: c.ink }]}>{initialOf(a)}</Text>
            </View>
          ))}
        </View>
        {picked ? (
          <View testID="tile-tick" style={[styles.tileTick, { backgroundColor: c.accent, borderColor: ring }]}>
            <SystemIcon icon={{ sf: 'checkmark', md: 'check' }} color={c.accentInk} size={16} />
          </View>
        ) : null}
      </View>
      {/* The whole name, never cut; a word too long even for a narrow tile breaks rather than spills out. */}
      <Text style={[type('headline'), styles.tileName, { color: c.ink }, breakLongWords]}>{name}</Text>
      {words ? <Text testID="tile-count" style={[type(roomy ? 'body' : 'subheadline'), styles.centerText, { color: c.muted }]}>{words}</Text> : null}
    </Pressable>
    </View>
  );
}

/** An outlined "add" tile beside small items: a dashed edge and no fill, with the plus and the word in the accent. */
export function AddTile({ label, text = 'Add', onPress }: { label: string; text?: string; onPress: () => void }) {
  const { c, os, text: type } = useTheme();
  const ring = useRing(false, c.tabLine);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} android_ripple={{ color: c.line }} {...ring.handlers}
      style={({ pressed }) => [styles.addTile, { borderColor: c.tabLine, ...pressedStyle(os, pressed) }, ring.style]}>
      <SystemIcon icon={{ sf: 'plus', md: 'add' }} color={c.accent} />
      <Text maxFontSizeMultiplier={LABEL_SCALE_CAP} style={[type('headline'), { color: c.accent }]}>{text}</Text>
    </Pressable>
  );
}

/** An empty card that is one big button: a tap anywhere on it (the 4:3 tinted spot, the lines below, the padding) calls
 *  `onPress`. A disc with `icon` and the `title` sit in the spot; `inSpot` rides in its corner and `children` go below
 *  it. A press shrinks the card to 0.98 for 120 ms, unless the phone's Reduce Motion is on. No fixed height, so the
 *  words never get cut at bigger text sizes. */
export function AddCard({ label, title, icon, onPress, testID, spotTestID, cardStyle, inSpot, children }: {
  label: string; title: string; icon: Icon; onPress: () => void; testID?: string; spotTestID?: string;
  cardStyle?: StyleProp<ViewStyle>; inSpot?: ReactNode; children?: ReactNode;
}) {
  const { c, os, roomy, reduceMotion, text: type, minTarget } = useTheme();
  const [focused, setFocused] = useState(false);
  const ring = useWebFocusRing(focused);
  const disc = roomy ? 60 : 52;
  const [scale] = useState(() => new Animated.Value(1));
  const to = (toValue: number) => {
    if (reduceMotion) return;
    Animated.timing(scale, { toValue, duration: 120, useNativeDriver: Platform.OS !== 'web' }).start();
  };
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} onPressIn={() => to(0.98)} onPressOut={() => to(1)}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} style={({ pressed }) => [styles.addCard, { minHeight: minTarget }, pressedStyle(os, pressed), ring]}>
        <View testID={testID} style={[styles.addCardBody, cardStyle]}>
          <View testID={spotTestID} style={[styles.spot, { backgroundColor: c.accentSoft }]}>
            {/* A fixed symbol in a fixed disc: it does not grow with the text (the words do). */}
            <View testID="add-card-disc" style={[styles.spotDisc, { width: disc, height: disc, borderRadius: disc / 2, backgroundColor: c.surface }]}>
              <SystemIcon icon={icon} color={c.accent} size={disc / 2} />
            </View>
            <Text style={[type('headline'), styles.centerText, { color: c.accent }]}>{title}</Text>
            {inSpot}
          </View>
          {children}
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** The corner of the big empty-state spot card. */
const SPOT_CORNER = 14;
const STAMP_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A small decorative stamp for a card's top-right corner, marked with the month then the day. Not a control:
 *  hidden from screen readers, and touches pass through it. */
export function DateStamp({ date: given, testID = 'date-stamp' }: { date?: Date; testID?: string }) {
  const { c, font } = useTheme();
  const date = given ?? new Date();
  const ink = { color: c.accent, ...font('semibold') };
  return (
    <View testID={testID} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
      style={[styles.stamp, { borderColor: c.accent, backgroundColor: c.surface }]}>
      <Text accessible={false} allowFontScaling={false} style={[STAMP_MARK, styles.stampMark, ink]}>{STAMP_MONTHS[date.getMonth()]}</Text>
      <Text accessible={false} allowFontScaling={false} style={[STAMP_MARK, styles.stampMark, ink]}>{String(date.getDate())}</Text>
    </View>
  );
}

/** A whole-row checkbox, radio or switch: the full row is the 44 pt+ target, a plain grouped row like the phone's own
 *  settings. A radio shows a ring at the end, empty and muted, then a filled accent ring when picked; a checkbox shows an
 *  empty round mark that gets an accent check. Switches are the phone's own switch with the word On or Off beside it. */
export function Choice({ label, title, detail, checked, onPress, kind, disabled, busy }: {
  label: string; title: string; detail?: string; checked: boolean; onPress: () => void; kind: 'checkbox' | 'radio' | 'switch';
  /** Can't be tapped, but stays fully readable (never faded); the detail line says why. */
  disabled?: boolean;
  /** Working: presses are ignored and a spinner shows in place of the mark; the words and the size stay. */
  busy?: boolean;
}) {
  const { c, os, dark, text: type, minTarget } = useTheme();
  const off = !!disabled || !!busy;
  const sw = switchColors(c, dark);
  const ring = useRing();
  const box: Icon = checked ? { sf: 'checkmark.circle', md: 'check_box' } : { sf: 'circle', md: 'check_box_outline_blank' };
  return (
    <Pressable
      accessibilityRole={kind}
      accessibilityLabel={label}
      accessibilityState={{ checked, ...(disabled ? { disabled: true } : {}), ...(busy ? { busy: true } : {}) }}
      accessibilityHint={kind === 'switch' ? detail : undefined}
      aria-checked={checked} // the web build reads aria-checked, not accessibilityState
      // QA-R11: the same for busy: on the web aria-busy, only while busy. Phones keep accessibilityState.
      {...(os === 'web' && busy ? { 'aria-busy': true } : null)}
      disabled={off || undefined}
      onPress={onPress}
      android_ripple={{ color: c.line }}
      {...ring.handlers}
      style={({ pressed }) => [styles.choice, { minHeight: minTarget + 8, minWidth: minTarget, ...pressedStyle(os, pressed, { disabled, busy }) }, ring.style]}
    >
      {kind === 'checkbox' ? (busy ? <SpinBox size={ICON_ROW} color={c.ink} /> : <SystemIcon icon={box} color={disabled ? c.muted : checked ? c.accent : c.muted} size={ICON_ROW} />) : null}
      <View style={styles.grow}>
        <Txt variant="headline" style={disabled ? { color: c.muted } : undefined}>{title}</Txt>
        {detail ? <Txt tone="muted">{detail}</Txt> : null}
      </View>
      {kind === 'radio' ? (busy ? <SpinBox size={ICON_ROW} color={c.ink} /> :
        <SystemIcon icon={checked ? { sf: 'checkmark.circle.fill', md: 'radio_button_checked' } : { sf: 'circle', md: 'radio_button_unchecked' }} color={disabled ? c.muted : checked ? c.accent : c.muted} size={ICON_ROW} />
      ) : null}
      {kind === 'switch' ? (
        <View style={styles.switchBox} pointerEvents="none" {...hidden}>
          <Text style={[type('headline'), { color: c.ink }]}>{checked ? 'On' : 'Off'}</Text>
          {/* The web's default On thumb is teal (phones ignore activeThumbColor); the Off track is muted, not line,
              so the switch shows at 3:1 (WCAG 1.4.11). */}
          <Switch style={{ minHeight: minTarget }} value={checked} disabled={off} trackColor={{ true: sw.on, false: sw.off }} thumbColor={sw.thumb} {...({ activeThumbColor: sw.thumb } as object)} />
        </View>
      ) : null}
    </Pressable>
  );
}

/** On the web a rounded field draws its own focus ring: a FOCUS.width edge in the focus-ring colour (3:1 in every set) that follows its corners (the browser's square
 *  outline is turned off on the input; see `noWebOutline`). At rest the edge is clear, so focusing never shifts the
 *  words. Phones keep their own focus look, so this is empty there. */
export function useWebFocusRing(focused: boolean, onAccent = false): ViewStyle | null {
  const { os, extras } = useTheme();
  return os === 'web' ? { borderWidth: FOCUS.width, borderColor: focused ? (onAccent ? extras.focusRingOnAccent : extras.focusRing) : CLEAR } : null;
}

/** The browser's own outline off, for a text input inside a field that draws `useWebFocusRing`. Empty on phones. */
export function noWebOutline(): TextStyle {
  return (Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) as TextStyle;
}

/** Ties an error to its input (SPEC-COMPONENT-STATES CS-15, CS-18). `input` goes on the control: aria-invalid, the words as
 *  accessibilityHint (what iOS and Android read), and on the web aria-describedby pointing at the alert's id (react-native-web
 *  passes aria-describedby through to the DOM; its accessibilityHint has no DOM mapping). `alert` goes on the one alert View.
 *  An empty or missing error gives aria-invalid false and no hint or link. */
export function useErrorLink(error: string | undefined) {
  const id = useId();
  const has = !!error;
  const { os } = useTheme();
  const web = os === 'web';
  return {
    has,
    input: { 'aria-invalid': has, accessibilityHint: has ? error : undefined, ...(web && has ? { 'aria-describedby': id } : {}) },
    alert: web ? { id } : {},
  };
}

/** A text field with its label above, always visible and used as the accessible name. An error shows as words below,
 *  announced by screen readers, and marks the input invalid. At least 56 pt tall. */
export function Field(props: TextInputProps & { label: string; error?: string; underline?: boolean; strongLine?: boolean; edge?: boolean; disabled?: boolean }) {
  const { c, os, text: type, minTarget, extras } = useTheme();
  const { label, error, style, onFocus, onBlur, underline, strongLine, edge, disabled, ...rest } = props;
  const typing = useTypingField(); // a tab bar steps aside while this field is focused
  const link = useErrorLink(error);
  const [focused, setFocused] = useState(false);
  // iPhone and the web: a filled rounded box with no edge. Android: Material's outlined text field.
  // `underline` writes on the surface it sits on: no fill and one rule under the words, in the quiet line colour;
  // `strongLine` draws that rule in the stronger edge colour (3:1 against the page and the surface in every theme and mode).
  const box: TextStyle = underline
    ? { borderBottomWidth: 1, borderBottomColor: strongLine ? c.tabLine : c.line, backgroundColor: CLEAR, paddingHorizontal: 0, paddingTop: 4, paddingBottom: 8 }
    : os === 'android'
    ? { borderWidth: 1, borderColor: c.muted, backgroundColor: CLEAR, borderRadius: RADIUS.small }
    : { borderWidth: edge ? 1 : 0, ...(edge ? { borderColor: c.tabLine } : null), backgroundColor: c.fill, borderRadius: RADIUS.medium };
  // On the web a rounded field draws its own 2 pt focus edge that follows its corners; at rest the edge is clear so
  // focusing never shifts the words. Phones keep their own focus look.
  // With `underline` only the bottom rule changes, so the field keeps its look and its words never shift.
  const webRing = useWebFocusRing(focused);
  const ring: TextStyle | null = webRing
    ? ({ ...(underline ? (focused ? { borderBottomWidth: 2, borderBottomColor: c.accent } : {}) : webRing), ...noWebOutline() } as TextStyle)
    : null;
  const bad: TextStyle | null = error ? (underline ? { borderBottomWidth: 2, borderBottomColor: c.dangerText } : { borderWidth: 2, borderColor: c.dangerText }) : null;
  // A focused error field on the web keeps its danger edge and adds an outer ring in the focus-ring colour, so focus still shows.
  const errorRing = webRing && error && focused ? ({ boxShadow: `0 0 0 ${FOCUS.width}px ${extras.focusRing}` } as unknown as TextStyle) : null;
  // CS-20: a disabled field cannot be edited, says so, and takes the disabled fill and muted ink (no opacity on its words).
  const off: TextStyle | null = disabled ? { color: c.muted, ...(underline ? null : { backgroundColor: extras.disabledFill }) } : null;
  return (
    <View style={styles.field}>
      <Txt variant="headline">{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        {...link.input}
        placeholderTextColor={c.muted}
        {...rest}
        {...(disabled ? { editable: false, accessibilityState: { disabled: true } } : null)}
        onFocus={(e) => { typing.onFocus(); setFocused(true); onFocus?.(e); }}
        onBlur={(e) => { typing.onBlur(); setFocused(false); onBlur?.(e); }}
        style={[styles.input, { minHeight: minTarget + 12 }, type('body'), { color: c.ink }, box, ring, bad, errorRing, off, style]}
      />
      {error ? (
        <View {...link.alert} accessible accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Txt variant="subheadline" tone="danger">{error}</Txt>
        </View>
      ) : null}
    </View>
  );
}

/** Content sits on the plain background, so a Card is only a padded group with no fill or outline. Settings-style
 *  lists use GroupedSection instead. */
export function Card({ children, style, testID }: { children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return <View testID={testID} style={[styles.card, style]}>{children}</View>;
}

/** The Settings-style grouped section (iPhone inset grouped list; Android outlined card), for settings lists. */
export function GroupedSection({ children, style, testID }: { children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { c, os } = useTheme();
  const look = os === 'android' ? { borderWidth: 1, borderColor: c.line, borderRadius: RADIUS.medium } : { borderWidth: 0, borderRadius: RADIUS.medium };
  return <View testID={testID} style={[styles.card, { backgroundColor: c.surface }, look, style]}>{children}</View>;
}

/** A screen on the page color, inside the safe area. `footer` is the screen's one main action, fixed under the
 *  scrolling words and above any tab bar, so it is on screen without scrolling (a form's Save). */
export function Screen({ children, scroll = true, testID, footer, fabSpace = false }: {
  children?: ReactNode; scroll?: boolean; testID?: string; footer?: ReactNode;
  /** Web: the screen shows a FAB, so keep the FAB's room clear at the bottom (scroll padding and content padding), and a
   *  control that gets focus scrolls above the FAB instead of under it (WCAG 2.4.11). Off by default; no effect on phones. */
  fabSpace?: boolean;
}) {
  const { c, os, minTarget, fontScale, text } = useTheme();
  const under = useTabBarSpace(); // room under a floating tab bar
  const room = under && !footer ? { paddingBottom: SPACE.xxl + under } : null;
  // A11Y-P2-17: the FAB's whole layer, as FAB draws it: its bottom gap and the tab bar under it, its button (minTarget, or
  // the word's line at this text size) and a compact FAB's caption line with its gap. Web only.
  const fab = fabSpace && os === 'web'
    ? SPACE.lg + under + Math.max(minTarget, (text('body').lineHeight ?? 0) * fontScale) + SPACE.xs + (text('footnote').lineHeight ?? 0) * fontScale
    : 0;
  // The FAB's room is always more than the content's own bottom padding (and the tab bar's room, which it includes).
  const fabRoom = fab ? { paddingBottom: fab } : null;
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.fill, { backgroundColor: c.bg }]} testID={testID}>
      {scroll ? (
        <ScrollView
          // The browser keeps scroll-padding clear when it scrolls a focused control into view, for every row, not only the last.
          {...(fab ? { style: { scrollPaddingBottom: fab } as ViewStyle } : null)}
          contentContainerStyle={fabRoom ? [styles.screen, room, fabRoom] : [styles.screen, room]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >{children}</ScrollView>
      ) : (
        <View style={fabRoom ? [styles.screen, styles.fill, room, fabRoom] : [styles.screen, styles.fill, room]}>{children}</View>
      )}
      {footer ? (
        <View style={[styles.footer, { backgroundColor: c.bg, borderTopColor: c.line, paddingBottom: SPACE.md + under }]}>{footer}</View>
      ) : null}
    </SafeAreaView>
  );
}

/** A spinner WITH words: people need to know something is happening. */
export function Loading({ words }: { words: string }) {
  const { c, os } = useTheme();
  // Android reads the live region. VoiceOver ignores live regions, and on the web this one mounts already filled, so iPhone and
  // the web announce the words (once when shown, again when they change). The web drops the region so the words are read once.
  useEffect(() => { if (os !== 'android') announce(words, os); }, [words, os]);
  return (
    <View style={styles.loading} accessibilityLiveRegion={os === 'web' ? undefined : 'polite'}>
      <ArcTrack side={36} testID="loading-track">
        <ActivityIndicator size="large" color={c.muted} />
      </ArcTrack>
      <Txt tone="muted">{words}</Txt>
    </View>
  );
}

/** A short message in the flow of the screen. A live region, so screen readers announce it; with `onClose` it gets a
 *  visible "OK" button. */
export function Notice({ text, onClose, tone = 'info' }: { text: string; onClose?: () => void; tone?: 'info' | 'good' }) {
  const { c } = useTheme();
  return (
    <NoticeBox fill={tone === 'good' ? c.safeSoft : c.accentSoft}>
      <View accessible accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.grow}>
        <Txt style={{ color: tone === 'good' ? c.safe : c.ink }}>{text}</Txt>
      </View>
      {onClose ? <Button label="OK, hide this message" text="OK" variant="secondary" style={boxButtonStyle(c.muted)} onPress={onClose} /> : null}
    </NoticeBox>
  );
}

/** A button that sits inside a soft message box: no fill (the box shows through) and a muted outline, 3:1 or better against
 *  the box, so action and Close both read as buttons in every theme and mode. Internal, shared by Notice and Banner. */
export function boxButtonStyle(muted: string): ViewStyle {
  return { backgroundColor: CLEAR, borderColor: muted, borderWidth: 1 };
}

/** Notice's box (soft fill, quiet edge, rounded, padded). Shared with Banner; internal, not exported from the index. */
export function NoticeBox({ fill, children, style, testID }: { fill: string; children?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const { c } = useTheme();
  return <View testID={testID} style={[styles.notice, { backgroundColor: fill, borderColor: c.line }, style]}>{children}</View>;
}

/** The list could not load: words and a "Try again" button, nothing to dismiss. A polite live region, so a screen reader
 *  announces it. Leave `title` out for the one-line version above a list that is still on the phone. Every word is a prop. */
export function ErrorState({ title, line, onRetry, retryLabel = 'Try again', retrying, testID }: { title?: string; line: string; onRetry: () => void; retryLabel?: string; /** The retry is under way: the button is busy and presses are ignored. */ retrying?: boolean; testID?: string }) {
  return (
    <View testID={testID} accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.state}>
      <View accessible style={styles.state}>
        {title ? <Txt variant="title2" role="header">{title}</Txt> : null}
        <Txt>{line}</Txt>
      </View>
      <Button variant="tinted" label={retryLabel} busy={retrying} onPress={onRetry} />
    </View>
  );
}

/** A list with nothing in it says what to do next, with at most one verb button. */
export function EmptyState({ title, line, button, testID }: { title: string; line: string; button?: { label: string; onPress: () => void; busy?: boolean; text?: string }; testID?: string }) {
  const { roomy } = useTheme();
  return (
    <View testID={testID} style={styles.state}>
      <Txt variant="title2" role="header">{title}</Txt>
      <Txt tone={roomy ? undefined : 'muted'}>{line}</Txt>
      {button ? <Button variant="tinted" label={button.label} text={button.text} busy={button.busy} onPress={button.onPress} /> : null}
    </View>
  );
}

/** A quiet pill with an icon and words; once `set`, the words are stronger. 44 pt tall (48 in the roomy preset); the label may
 *  take two lines (any number when roomy) and is clipped with an ellipsis after that. */
export function Chip({ icon, label, set, onPress, testID, disabled }: {
  icon: Icon; label: string; set: boolean; onPress: () => void; testID?: string;
  /** Can't be tapped: no press, no dimming while pressed. */
  disabled?: boolean;
}) {
  const { c, os, roomy, minTarget } = useTheme();
  const ring = useRing(false, c.tabLine);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={disabled ? { selected: set, disabled: true } : { selected: set }}
      // QA-R10: react-native-web drops accessibilityState, so on the web `set` is said with aria-pressed (a toggle button;
      // aria-selected is not allowed on a button). Phones keep accessibilityState.
      {...(os === 'web' ? { 'aria-pressed': set } : null)}
      disabled={disabled || undefined}
      onPress={onPress}
      android_ripple={{ color: c.line }}
      {...ring.handlers}
      style={({ pressed }) => [styles.chip, { minHeight: minTarget, minWidth: minTarget, backgroundColor: c.accentSoft, borderColor: c.tabLine, ...pressedStyle(os, pressed, { disabled }) }, ring.style]}
    >
      <SystemIcon icon={icon} color={c.accent} />
      <Txt variant={set ? 'headline' : 'body'} numberOfLines={roomy ? undefined : 2} style={styles.grow}>{label}</Txt>
    </Pressable>
  );
}

/** Drawn as a field, but one button (44 pt, 48 in the roomy preset): a tap opens search on another screen, where the typing happens. A quiet gray
 *  fill, never the accent. `hint` is read after the name; leave it out when the name says enough. */
export function SearchField({ label, hint, onPress, testID, disabled }: { label: string; hint?: string; onPress: () => void; testID?: string; disabled?: boolean }) {
  const { c, os, minTarget, extras } = useTheme();
  const ring = useRing();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled || undefined}
      onPress={onPress}
      android_ripple={{ color: c.line }}
      {...ring.handlers}
      style={({ pressed }) => [styles.searchField, { minHeight: minTarget, backgroundColor: disabled ? extras.disabledFill : c.fill, ...pressedStyle(os, pressed, { disabled }) }, ring.style]}
    >
      <SystemIcon icon={{ sf: 'magnifyingglass', md: 'search' }} color={c.muted} />
      <Txt tone="muted" style={styles.grow}>{label}</Txt>
    </Pressable>
  );
}

/** An iOS-style alert over the screen: a short title, then two plain text buttons side by side with no fill. The safe
 *  choice (`keep`) is semibold and is what the phone's back action does; the destructive one is red regular words. */
export function AlertDialog({ title, body, keep, destroy, onKeep, onDestroy }: {
  title: string; body?: string; keep: string; destroy: string; onKeep: () => void; onDestroy: () => void;
}) {
  const { c, os } = useTheme();
  const words = (label: string, color: string, weight: 'regular' | 'semibold', onPress: () => void, first: boolean) => (
    <AlertButton label={label} color={color} weight={weight} onPress={onPress} first={first} />
  );
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onKeep}>
      <View style={[styles.scrim, { backgroundColor: c.scrim }]}>
        <View accessibilityViewIsModal aria-modal style={[styles.alert, { backgroundColor: c.surface, borderRadius: dialogRadius(os) }]}>
          <View style={styles.alertWords}>
            <Txt variant="headline" role="header" style={styles.center}>{title}</Txt>
            {body ? <Txt style={styles.center}>{body}</Txt> : null}
          </View>
          <View style={[styles.alertRow, { borderTopColor: c.line }]}>
            {words(keep, c.ink, 'semibold', onKeep, true)}
            {words(destroy, c.dangerText, 'regular', onDestroy, false)}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function AlertButton({ label, color, weight, onPress, first }: { label: string; color: string; weight: 'regular' | 'semibold'; onPress: () => void; first: boolean }) {
  const { c, os, text: type, font, minTarget } = useTheme();
  const ring = useRing();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} android_ripple={{ color: c.line }} {...ring.handlers}
      {...({ autoFocus: first } as object)}
      style={({ pressed }) => [styles.alertBtn, { minHeight: minTarget }, first ? { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: c.line } : null,
        pressedStyle(os, pressed), ring.style]}>
      <Text style={[type('body'), font(weight), styles.center, { color }]}>{label}</Text>
    </Pressable>
  );
}

/** What a bottom sheet does with a drag: a clear downward drag, released far or fast enough, closes. */
function sheetPan(close: () => void): PanResponderCallbacks {
  return {
    onMoveShouldSetPanResponder: (_e, g) => g.dy > 12 && Math.abs(g.dy) > Math.abs(g.dx) * 2,
    onPanResponderRelease: (_e, g) => { if (sheetShouldClose(g.dy, g.vy)) close(); },
  };
}

/** A sheet from the bottom of the screen. It shows a grabber and closes with a swipe down, but the visible Close
 *  button inside stays (never gesture-only). With Reduce Motion on it fades in instead of sliding. `label` is the
 *  sheet's accessible name: a modal dialog named `label`, and on iPhone the name is announced once when it opens. */
export function BottomSheet({ testID, label, onClose, closeLabel = 'Close', children }: {
  testID: string; label: string; onClose: () => void; closeLabel?: string; children?: ReactNode;
}) {
  const { c, os, reduceMotion, minTarget } = useTheme();
  const drag = useMemo(() => PanResponder.create(sheetPan(onClose)), [onClose]);
  const corner = dialogRadius(os);
  // A11Y-P2-1: VoiceOver never reads the label of a container it does not stop on, so on iPhone the sheet's name is announced
  // once when it opens. The web reads it from the dialog role and aria-label; Android is left as it was.
  useEffect(() => { if (os === 'ios') announce(label, os); }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once on open
  return (
    <Modal transparent visible animationType={reduceMotion ? 'fade' : 'slide'} onRequestClose={onClose}>
      <View style={styles.sheetScrim}>
        {/* A tap outside closes it. Not a second Close for screen readers: the visible Close button below is the one. */}
        <Pressable testID={`${testID}-scrim`} accessible={false} accessibilityLabel={closeLabel} importantForAccessibility="no" onPress={onClose} style={[StyleSheet.absoluteFill, { minHeight: minTarget, minWidth: minTarget, backgroundColor: c.scrim }]} />
        <SafeAreaView edges={['bottom']} testID={testID} role="dialog" accessibilityLabel={label} accessibilityViewIsModal aria-modal
          style={[styles.menu, { backgroundColor: c.surface, borderTopLeftRadius: corner, borderTopRightRadius: corner }]}>
          {/* The swipe lives on the grabber strip, so a swipe inside tall content scrolls it instead of closing. */}
          <View testID={`${testID}-grab`} style={[styles.grabStrip, { minHeight: minTarget }]} {...drag.panHandlers}>
            <View style={[styles.grabber, { backgroundColor: c.muted }]} {...hidden} />
          </View>
          <ScrollView testID={`${testID}-scroll`} style={styles.sheetBody} contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          <Button label={closeLabel} variant="quiet" onPress={onClose} />
        </SafeAreaView>
      </View>
    </Modal>
  );
}

/** One rounded image tile: 16 pt corners, a soft shadow in light mode, clipped children, never under 44 pt. With `onPress`
 *  it is a button named `label`. Without `onPress`, a `label` makes it one image stop (role image, named `label`, the "+N"
 *  chip is not a separate stop); with neither it is a plain decorative view. `extra` above 0 draws a solid dark "+extra"
 *  chip bottom-right. `compact` is a hint for the content the app draws (it does nothing visual here). */
export function ImageTile({ children, onPress, label, extra, compact: _compact, disabled, testID }: {
  children?: ReactNode; onPress?: () => void; label?: string; extra?: number; compact?: boolean; disabled?: boolean; testID?: string;
}) {
  const { c, os, dark, text: type, minTarget } = useTheme();
  const ring = useRing();
  const more = typeof extra === 'number' && Number.isFinite(extra) && extra > 0 ? Math.floor(extra) : 0;
  const named = typeof label === 'string' && label.trim() !== '' ? label : undefined;
  // A button always has a name: with onPress and no label it falls back to "Open", and a dev build warns once.
  const warned = React.useRef(false);
  React.useEffect(() => {
    if (!onPress || named || warned.current || !isDev()) return;
    warned.current = true;
    console.warn('ImageTile: onPress is set without a label, so the tile is named "Open". Pass a label that says what the tile opens.');
  });
  const body = (
    <>
      {children}
      {more ? (
        <View style={styles.imageChip} pointerEvents="none">
          <Text numberOfLines={1} maxFontSizeMultiplier={LABEL_SCALE_CAP} style={[type('headline'), styles.imageChipText]}>{`+${more}`}</Text>
        </View>
      ) : null}
    </>
  );
  const look = [styles.imageTile, { minHeight: minTarget, minWidth: minTarget, backgroundColor: c.photo }];
  return (
    <View style={[styles.imageShadow, { minHeight: minTarget, minWidth: minTarget }, photoShadow(dark)]}>
      {onPress ? (
        <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={named ?? 'Open'} accessibilityState={disabled ? { disabled: true } : undefined} disabled={disabled || undefined} onPress={() => { if (!disabled) onPress(); }} {...ring.handlers} style={({ pressed }) => [look, pressedStyle(os, pressed, { disabled }), ring.style]}>
          {body}
        </Pressable>
      ) : named ? (
        <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={named} style={look}>{body}</View>
      ) : (
        <View testID={testID} style={look}>{body}</View>
      )}
    </View>
  );
}

/** Catches a tile whose drawing throws (the tile stays empty), reports it once, and tries again when `resetKey` changes. */
class TileBoundary extends React.Component<{ children: ReactNode; resetKey: string; index: number; onError?: (index: number, error: unknown) => void }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch(error: unknown) { try { this.props.onError?.(this.props.index, error); } catch { /* a broken reporter must not break the tile */ } }
  override componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }
  override render() { return this.state.failed ? null : this.props.children; }
}
const Draw = ({ draw }: { draw: () => ReactNode }) => <>{draw()}</>;
let itemsVersion = 0;
const isDev = () => typeof __DEV__ !== 'undefined' && __DEV__;

/** A list of images as at most 4 rounded tiles: 1 alone in its own shape, 2 side by side, 3 = one wide and two squares,
 *  4 or more = one wide and three squares, the last with a "+N" chip. The app draws each item (`renderItem`), says each
 *  tile's name (`labelFor`, required: it must say the extra count when extra > 0; a tile with no name is inert) and
 *  handles the open (`onOpen`). `onError(index, error)` hears about a tile that failed to draw. */
export function Mosaic({ items, renderItem, labelFor, onOpen, onError, testID }: {
  items: { id: string; width?: number; height?: number }[];
  renderItem: (item: { id: string; width?: number; height?: number }, o: { index: number; wide: boolean; compact: boolean }) => ReactNode;
  labelFor: (index: number, total: number, extra: number) => string;
  onOpen: (index: number) => void;
  onError?: (index: number, error: unknown) => void;
  testID?: string;
}) {
  const warned = React.useRef({ count: false, name: false });
  const version = React.useMemo(() => ++itemsVersion, [items]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = items.length;
  const { big, small, more } = mosaicShape(n);
  const names = items.map((_it: unknown, i: number) => {
    const extra = more && i === big + small - 1 ? more : 0;
    let name = '';
    try { name = labelFor(i, n, extra); } catch { name = ''; }
    return typeof name === 'string' ? name : '';
  });
  const problem: 'name' | 'count' | null = names.some((t: string) => !t) ? 'name'
    : more > 0 && !(names[big + small - 1] ?? '').includes(String(more)) ? 'count' : null;
  React.useEffect(() => {
    if (!isDev() || !problem) return;
    if (problem === 'name' && !warned.current.name) {
      warned.current.name = true;
      console.warn('Mosaic: labelFor returned no text (or threw) for a tile, so that tile is not tappable. Give every tile a spoken name.');
    } else if (problem === 'count' && !warned.current.count) {
      warned.current.count = true;
      console.warn('Mosaic: labelFor must say the extra count when extra is above 0, so a screen reader hears what the "+N" chip shows.');
    }
  });
  if (!n) return null;
  const shapes = mosaicTiles(n, clampAspect(items[0]));
  const seen = new Map<string, number>();
  const tile = (i: number, style: object) => {
    const item = items[i]!;
    const extra = more && i === big + small - 1 ? more : 0;
    const dup = seen.get(item.id) ?? 0;
    seen.set(item.id, dup + 1);
    const name = names[i] ?? '';
    const wide = i < big;
    const key = dup ? `${item.id}#${dup}` : item.id;
    return (
      <View key={key} style={style}>
        <ImageTile label={name} extra={extra} compact={!wide} {...(name ? { onPress: () => onOpen(i) } : {})}>
          <TileBoundary resetKey={`${key}@${version}`} index={i} {...(onError ? { onError } : {})}><Draw draw={() => renderItem(item, { index: i, wide, compact: !wide })} /></TileBoundary>
        </ImageTile>
      </View>
    );
  };
  return (
    <View testID={testID} style={styles.mosaic}>
      {big ? tile(0, { width: '100%', aspectRatio: shapes[0]!.aspect }) : null}
      {small ? (
        <View style={[styles.mosaicRow, styles.mosaic]}>
          {Array.from({ length: small }, (_v: unknown, k: number) => tile(big + k, { flex: 1, aspectRatio: shapes[big + k]!.aspect }))}
        </View>
      ) : null}
    </View>
  );
}

const CHIP_BG = '#1C1C1E';
const CHIP_INK = '#FFFFFF';
const CHIP_EDGE = 'rgba(255, 255, 255, 0.35)'; // a light hairline so the chip reads on dark images
/** QA-R21: the base look of WebSoftButton, the same two styles react-native-web gives a Pressable: View's reset, with
 *  the same key and declarations so it compiles to the very same reset class (lowest precedence, so the Button's own
 *  styles always win), and Pressable's active style (pointer cursor, touch action). Web-only keys, hence the casts. */
const webStyles = StyleSheet.create({
  view$raw: {
    alignContent: 'flex-start', alignItems: 'stretch', backgroundColor: CLEAR, border: '0 solid black', boxSizing: 'border-box', display: 'flex',
    flexBasis: 'auto', flexDirection: 'column', flexShrink: 0, listStyle: 'none', margin: 0, minHeight: 0, minWidth: 0, padding: 0,
    position: 'relative', textDecoration: 'none', zIndex: 0,
  } as ViewStyle,
  active: { cursor: 'pointer', touchAction: 'manipulation' } as ViewStyle,
});

const styles = StyleSheet.create({
  spinBox: { alignItems: 'center', justifyContent: 'center' },
  imageShadow: { flex: 1, borderRadius: RADIUS.photo },
  imageTile: { flex: 1, overflow: 'hidden', borderRadius: RADIUS.photo },
  // A solid dark chip, the same in light and dark; white on it is well over 7:1.
  imageChip: { position: 'absolute', end: SPACE.sm, bottom: SPACE.sm, backgroundColor: CHIP_BG, borderRadius: RADIUS.medium, paddingHorizontal: 10, paddingVertical: 6, maxWidth: '100%', borderWidth: StyleSheet.hairlineWidth, borderColor: CHIP_EDGE },
  imageChipText: { color: CHIP_INK },
  mosaic: { gap: SPACE.sm },
  mosaicRow: { flexDirection: 'row' },
  ring: { borderWidth: 2 },
  badge: { alignSelf: 'center', flexShrink: 0, minWidth: 24, paddingHorizontal: 8, paddingVertical: 2, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row' },
  wrap: { flexWrap: 'wrap' },
  rowWords: { flex: 1, flexShrink: 1 },
  rowValue: { flexShrink: 1 },
  listRow: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: SPACE.md, paddingVertical: 10 },
  headerLarge: { paddingVertical: SPACE.sm, gap: SPACE.xs },
  headerBar: { justifyContent: 'center', paddingVertical: SPACE.sm },
  alert: { alignSelf: 'center', width: '100%', maxWidth: 320, overflow: 'hidden' },
  alertWords: { paddingHorizontal: SPACE.lg, paddingTop: 20, paddingBottom: SPACE.lg, gap: SPACE.xs },
  alertRow: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  alertBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACE.sm, paddingVertical: 10 },
  sheetScrim: { flex: 1, justifyContent: 'flex-end' },
  menu: { width: '100%', maxWidth: 560, maxHeight: '88%', alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 20, gap: 14 },
  grabStrip: { alignSelf: 'stretch', justifyContent: 'center' },
  sheetBody: { flexShrink: 1 },
  sheetContent: { gap: 14 },
  grabber: { alignSelf: 'center', width: 36, height: 5, borderRadius: RADIUS.pill, opacity: 0.5 },
  menuRow: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  iconBtn: { flexDirection: 'column', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, gap: 2 },
  capsule: { alignSelf: 'flex-start' },
  btn: { borderRadius: RADIUS.pill, borderWidth: 1, paddingHorizontal: 18, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: SPACE.sm },
  choice: { paddingVertical: SPACE.sm, flexDirection: 'row', alignItems: 'center', gap: SPACE.md },
  switchBox: { flexDirection: 'row', alignItems: 'center', gap: SPACE.sm },
  field: { gap: 6 },
  back: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: SPACE.xs, paddingVertical: 10 },
  menuLine: { height: StyleSheet.hairlineWidth },
  tile: { alignSelf: 'stretch', alignItems: 'center', gap: 4, paddingHorizontal: 4, paddingVertical: 6 },
  tileRing: { alignSelf: 'stretch', minHeight: 64, borderRadius: RADIUS.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  tileOverlap: { marginLeft: -10 },
  tileName: { alignSelf: 'stretch', textAlign: 'center' },
  centerText: { textAlign: 'center' },
  spotDisc: { alignItems: 'center', justifyContent: 'center' },
  tileStack: { flexDirection: 'row', justifyContent: 'center' },
  tileDot: { width: 36, height: 36, borderRadius: RADIUS.pill, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tileTick: { position: 'absolute', top: -6, right: -4, width: 28, height: 28, borderRadius: RADIUS.pill, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  addTile: { minWidth: 64, minHeight: 64, borderRadius: RADIUS.medium, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  addCard: { alignSelf: 'stretch' },
  addCardBody: { padding: 12 },
  spot: { alignSelf: 'stretch', aspectRatio: 4 / 3, borderRadius: SPOT_CORNER, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 12 },
  stamp: { position: 'absolute', top: 10, right: 10, minWidth: 44, minHeight: 52, paddingHorizontal: 4, transform: [{ rotate: '4deg' }], borderWidth: 2, borderStyle: 'dotted', borderRadius: RADIUS.small, alignItems: 'center', justifyContent: 'center' },
  stampMark: { textAlign: 'center' },
  input: { paddingHorizontal: 14, paddingVertical: SPACE.md },
  card: { padding: 14, gap: SPACE.md },
  screen: { padding: SPACE.lg, gap: SPACE.lg, paddingBottom: SPACE.xxl },
  footer: { paddingHorizontal: SPACE.lg, paddingTop: SPACE.md, gap: SPACE.sm, borderTopWidth: StyleSheet.hairlineWidth },
  loading: { alignItems: 'center', justifyContent: 'center', padding: SPACE.xxl, gap: SPACE.md },
  state: { gap: SPACE.md },
  chip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, borderRadius: RADIUS.pill, borderWidth: 1, paddingHorizontal: SPACE.md, paddingVertical: SPACE.sm },
  searchField: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: SPACE.sm, borderRadius: RADIUS.medium, paddingHorizontal: SPACE.md, paddingVertical: 10 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: SPACE.md, borderRadius: RADIUS.medium, borderWidth: 1, padding: SPACE.md },
  scrim: { flex: 1, justifyContent: 'center', padding: SPACE.lg },
  fill: { flex: 1 },
  grow: { flex: 1 },
  center: { textAlign: 'center' },
});
