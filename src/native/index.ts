// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Chase Holroyd
// The one public entry of the /native layer: import from '@holroyd/building-blocks/native', never a deep path.
export {
  BASE_TARGET, COLOR_ROLES, contrast, dialogRadius, EMOJI_GLYPH, FONT_STACK, iconSize, isDark, LABEL_SCALE_CAP, MATERIAL_ROLES, MIN_TARGET, mix, MONO_PALETTE, nativeScheme, paletteFor, paletteFromCustom, photoShadow,
  pinchZoom, portableTokens, RADIUS, resolvePalette, SCREEN_LOOKS, SPACE, STAMP_MARK, statusBarStyle, TEXT_STYLES, textStyle, THEME_NAMES, themesCss, TYPE,
  type ColorPalette, type Colors, type FontWeightName, type OS, type PortableTokensOptions, type ScreenLook, type TextStyleName, type TextStyleSpec, type ThemeName, type ThemesCssOptions,
  type TokenFont,
} from './tokens';
export { useTheme, type Fonts, type Theme, type ThemeOptions } from './theme';
export { STANDARD_PRESET, type ThemePreset } from './preset';
export { ThemeProvider, type ThemeProviderProps } from './ThemeProvider';
export {
  createSystemAccessibility, useSystemAccessibility, type SystemAccessibility, type SystemAccessibilityStore,
} from './systemAccessibility';
export { IconProvider, type Icon, type IconOpts, type IconRender } from './IconProvider';
export { TAB_BAR_FLOAT_SPACE, TabBarSpaceContext, useTabBarSpace } from './tabBarSpace';
export { SHOW_AGAIN_MS, useTyping, useTypingField } from './typing';
export {
  AddCard, AddTile, AlertDialog, AvatarTile, Badge, BackButton, BottomSheet, Button, Card, Chip, Choice, DateStamp, EmptyState, ErrorState, Field, GroupedSection, IconButton, ImageTile, ListRow, Loading, MenuLine, MenuRow, Mosaic, noWebOutline, Notice, Row, Screen, ScreenHeader, SearchField, Stack, Txt, useWebFocusRing,
  type BadgeProps, type ButtonVariant, type TxtTone,
} from './kit';
export { clampAspect, mosaicShape, mosaicTiles } from './mosaic';
export {
  cssEasing, elevationFor, extrasFrom, FOCUS, MOTION, MOTION_RECIPES, motionFor, paletteExtrasFor, STATE, Z,
  type EasingName, type Extras, type MotionKind,
} from './tokensExtra';
export { figmaVariables, ROLE_NAMES, SEMANTIC_ROLES, semanticCss, semanticFor, semanticFrom, semanticTokens, type RoleName, type SemanticCssOptions } from './semantic';
export { paletteCss, SAGE_CSS_HEADER, SAGE_PALETTE, type PaletteCssOptions } from './palettes';
// components (one line each, alphabetical)
export { Accordion, type AccordionItem, type AccordionProps } from './components/Accordion';
export { AppTabBar, type AppTab, type AppTabBarProps } from './components/AppTabBar';
export { Avatar, type AvatarProps, type AvatarSize } from './components/Avatar';
export { Banner, type BannerProps, type BannerTone } from './components/Banner';
export { BatchReview, type BatchAsideItem, type BatchAsideLine, type BatchDestination, type BatchReviewProps } from './components/BatchReview';
export { ButtonGroup, type ButtonGroupItem, type ButtonGroupProps } from './components/ButtonGroup';
export { Carousel, type CarouselProps } from './components/Carousel';
export { Combobox, COMBOBOX_MAX_ROWS, type ComboboxOption, type ComboboxProps } from './components/Combobox';
export { DatePicker, type DatePickerProps, type NativePickerComponent, type NativePickerProps } from './components/DatePicker';
export { DemoBar, type DemoBarProps } from './components/DemoBar';
export { Divider, type DividerProps } from './components/Divider';
export { FAB, type FABProps } from './components/FAB';
export { FactorMeter, type FactorMeterFactor, type FactorMeterProps } from './components/FactorMeter';
export { FeedCard, type FeedCardProps, type FeedReaction } from './components/FeedCard';
export { ImageViewer, type ImageViewerItem, type ImageViewerProps } from './components/ImageViewer';
export { InputGroup, type InputGroupAddon, type InputGroupProps } from './components/InputGroup';
export { KeyboardAvoidingForm, type KeyboardAvoidingFormProps } from './components/KeyboardAvoidingForm';
export { Link, type LinkProps } from './components/Link';
export { Menu, type MenuItem, type MenuProps } from './components/Menu';
export { Modal, type ModalProps } from './components/Modal';
export { OtpInput, type OtpInputProps } from './components/OtpInput';
export { PasswordField, type PasswordFieldProps } from './components/PasswordField';
export { PinPad, type PinPadProps } from './components/PinPad';
export { Popover, type PopoverProps } from './components/Popover';
export { Progress, type ProgressProps, type ProgressTone } from './components/Progress';
export { PullToRefresh, type PullToRefreshProps } from './components/PullToRefresh';
export { RangeBar, type RangeBarProps } from './components/RangeBar';
export { RangeSlider, type RangeSliderProps } from './components/RangeSlider';
export { Rating, type RatingProps } from './components/Rating';
export { Select, type SelectOption, type SelectProps } from './components/Select';
export { SensitiveField, type SensitiveFieldProps, type SensitiveKind } from './components/SensitiveField';
export { Skeleton, type SkeletonProps } from './components/Skeleton';
export { Slider, type SliderProps } from './components/Slider';
export { Spinner, type SpinnerProps } from './components/Spinner';
export { StatusAction, type StatusActionProps, type StatusActionTone } from './components/StatusAction';
export { Stepper, type StepperProps } from './components/Stepper';
export { StepScale, type StepScaleProps, type StepScaleStep } from './components/StepScale';
export { StickySectionList, type StickySection, type StickySectionListProps } from './components/StickySectionList';
export { SwipeableRow, type SwipeableRowProps, type SwipeAction } from './components/SwipeableRow';
export { Switch, type SwitchProps } from './components/Switch';
export { Tabs, type TabItem, type TabsProps } from './components/Tabs';
export { Textarea, type TextareaProps } from './components/Textarea';
export { ToastProvider, useToast, type ToastApi, type ToastOptions, type ToastTone } from './components/Toast';
export { UploadStatus, type UploadStatusJob, type UploadStatusProps, type UploadStatusQueue, type UploadStatusWords } from './components/UploadStatus';
export { VideoPlayer, type VideoPlayerProps, type VideoSurfaceProps } from './components/VideoPlayer';
export { VideoPoster, type VideoPosterProps } from './components/VideoPoster';
