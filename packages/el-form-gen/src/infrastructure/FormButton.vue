<template>
  <ElButton class="dx-form-button" v-bind="$attrs">
    <template v-if="icon || $slots.icon" #icon>
      <slot name="icon">
        <DxSvgIcon v-if="icon" :icon="icon" />
      </slot>
    </template>
    <slot />
  </ElButton>
</template>

<script setup lang="ts">
import DxSvgIcon from './FormIcon.vue'

defineOptions({ name: 'FormButton', inheritAttrs: false })

defineProps<{
  /**
   * Remix Icon 名称，放入 Element Plus 按钮的 `icon` 插槽，由组件负责图标与文字间距。
   */
  icon?: string
}>()
</script>

<style scoped>
.dx-form-button :deep(.el-icon) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
}

.dx-form-button :deep(.dx-form-icon) {
  display: block;
  vertical-align: unset;
}
</style>
