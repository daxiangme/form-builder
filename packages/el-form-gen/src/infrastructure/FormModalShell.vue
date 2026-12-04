<template>
  <ElDialog
    :model-value="modelValue"
    :title="title"
    :class="['dx-form-modal', dialogClass, dialogRadiusBind.class]"
    width="var(--dx-form-modal-width)"
    :style="modalStyle"
    :align-center="alignCenter"
    :draggable="draggable"
    :overflow="dragOverflow"
    :body-class="bodyClass"
    :destroy-on-close="destroyOnClose"
    :close-on-click-modal="closeOnClickModal && !busy"
    :close-on-press-escape="closeOnPressEscape && !busy"
    :show-close="showClose && !busy"
    @update:model-value="handleModelValueUpdate"
    @closed="emit('closed')"
  >
    <div v-loading="loading" class="dx-form-modal__body">
      <slot />
    </div>

    <template v-if="showFooter || $slots.footer" #footer>
      <slot name="footer" :busy="busy" :close="requestClose" :confirm="requestConfirm">
        <div class="dx-form-modal__footer">
          <div class="dx-form-modal__footer-leading">
            <slot name="footer-leading" />
          </div>
          <div class="dx-form-modal__footer-actions">
            <ElButton v-if="showCancel" :disabled="busy" @click="requestClose">
              {{ resolvedCancelText }}
            </ElButton>
            <ElButton
              v-if="showConfirm"
              type="primary"
              :loading="confirmLoading"
              :disabled="confirmDisabled || loading"
              @click="requestConfirm"
            >
              {{ resolvedConfirmText }}
            </ElButton>
          </div>
        </div>
      </slot>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { computed, type CSSProperties } from 'vue'
import { DESIGNER_DIALOG_DEFAULT_RADIUS_PX, type DesignerRadiusValue } from '@daxiangme/form-core'
import { designerDialogRadiusBind } from '../designer-radius-style'
import { useFormLocale } from './use-form-locale'

defineOptions({ name: 'FormModalShell' })

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title?: string
    dialogClass?: string
    /** 弹窗外壳圆角；未指定或 `THEME` 时为 16px，数字为自定义像素。 */
    radius?: DesignerRadiusValue
    width?: string | number
    maxHeight?: string | number
    loading?: boolean
    confirmLoading?: boolean
    confirmDisabled?: boolean
    showFooter?: boolean
    showCancel?: boolean
    showConfirm?: boolean
    showClose?: boolean
    /** 取消按钮文案；未传时跟随当前 Element Plus 语言。 */
    cancelText?: string
    /** 确认按钮文案；未传时跟随当前 Element Plus 语言。 */
    confirmText?: string
    destroyOnClose?: boolean
    closeOnClickModal?: boolean
    closeOnPressEscape?: boolean
    alignCenter?: boolean
    draggable?: boolean
    dragOverflow?: boolean
    flushContentVertical?: boolean
  }>(),
  {
    title: '',
    dialogClass: '',
    radius: DESIGNER_DIALOG_DEFAULT_RADIUS_PX,
    width: 640,
    maxHeight: 'calc(100vh - var(--dx-form-space-4) * 2)',
    loading: false,
    confirmLoading: false,
    confirmDisabled: false,
    showFooter: true,
    showCancel: true,
    showConfirm: true,
    showClose: true,
    destroyOnClose: true,
    closeOnClickModal: true,
    closeOnPressEscape: true,
    alignCenter: true,
    draggable: true,
    dragOverflow: false,
    flushContentVertical: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [boolean]
  confirm: []
  cancel: []
  closed: []
}>()

const formLocale = useFormLocale()
const resolvedCancelText = computed(() => props.cancelText || formLocale.text('cancel'))
const resolvedConfirmText = computed(() => props.confirmText || formLocale.text('confirm'))
const busy = computed(() => props.loading || props.confirmLoading)
const bodyClass = computed(() =>
  props.flushContentVertical
    ? 'dx-form-modal__content dx-form-modal__content--flush-vertical'
    : 'dx-form-modal__content',
)
const dialogRadiusBind = computed(() => designerDialogRadiusBind(props.radius))
const modalStyle = computed<CSSProperties>(() => ({
  '--dx-form-modal-width': typeof props.width === 'number' ? `${props.width}px` : props.width,
  '--dx-form-modal-max-height':
    typeof props.maxHeight === 'number' ? `${props.maxHeight}px` : props.maxHeight,
  ...dialogRadiusBind.value.style,
}))

function requestClose() {
  if (busy.value) return
  emit('cancel')
  emit('update:modelValue', false)
}

function requestConfirm() {
  if (busy.value || props.confirmDisabled) return
  emit('confirm')
}

function handleModelValueUpdate(value: boolean) {
  if (value) {
    emit('update:modelValue', true)
    return
  }
  requestClose()
}

defineExpose({ busy, requestClose, requestConfirm })
</script>

<style>
.dx-form-modal.el-dialog {
  display: flex;
  flex-direction: column;
  max-width: calc(100vw - var(--dx-form-space-4) * 2);
  max-height: var(--dx-form-modal-max-height);
  overflow: hidden;
}

.dx-form-modal .el-dialog__header,
.dx-form-modal .el-dialog__footer {
  flex: 0 0 auto;
}

.dx-form-modal .dx-form-modal__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: var(--dx-form-space-2) var(--dx-form-space-3);
  width: 100%;
}

.dx-form-modal .dx-form-modal__footer-leading {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: flex-start;
  min-width: min-content;
}

.dx-form-modal .dx-form-modal__footer-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  margin-left: auto;
}

.dx-form-modal .el-dialog__body.dx-form-modal__content {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
  overflow: hidden;
}

.dx-form-modal .el-dialog__body.dx-form-modal__content--flush-vertical {
  padding-block: 0;
}

.dx-form-modal .dx-form-modal__body {
  display: flex;
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
  flex-direction: column;
}

.dx-form-modal .dx-form-modal__body > .dx-form-session {
  flex: 1 1 auto;
  min-height: 0;
  max-height: 100%;
}
</style>
