import type {
  FormPickerListProvider,
  FormPickerPagedListProvider,
  FormPickerPagedQuery,
  FormPickerProviderMap,
  FormPickerQueryBase,
  FormPickerReferenceProvider,
  FormPickerTreeProvider,
  FormPickerTreeQuery,
} from '@daxiangme/form-core'

interface LocalEmployee {
  id: string
  empNo: string
  name: string
  dept: string
  deptId: string
}

interface LocalRecord {
  id: string
  [key: string]: unknown
}

/**
 * 创建只使用内存数据的示例数据选择器注册表。
 *
 * 覆盖四种主区形态、左树叠加与懒加载，可直接注入 `pickerProviders`。没有真实接口时用来先跑通选择器：
 *
 * - `user`：`LIST` 静态最小写法
 * - `office_supplies`：`LIST` + 左树分类过滤
 * - `purchase_process`：`PAGED_LIST` 静态切页，无左树
 * - `employees`：`PAGED_LIST` + 远程 `search` + 左树部门过滤
 * - `expense_items`：`TREE` + 扁平数组自动组树 + 只允许选叶子
 * - `materials`：`TREE` + 左树仓库过滤
 * - `org_nodes`：`TREE` 懒加载，按 `parentId` 逐层取子节点
 * - `vendor_form` / `asset_form`：`LIST` 已绑定记录
 * - `published_forms`：`REFERENCE` 两段选择，记录段可落到列表、分页或树形
 *
 * @returns Provider 注册表
 */
export function createLocalPreviewPickerProviders(): FormPickerProviderMap {
  const providers: FormPickerProviderMap = {
    employees: createEmployeeProvider(),
    office_supplies: createOfficeSupplyProvider(),
    expense_items: createExpenseItemProvider(),
    materials: createMaterialProvider(),
    org_nodes: createOrgNodeProvider(),
    user: createDirectoryProvider('选择员工', localUsers()),
    vendor_form: createVendorProvider(),
    purchase_process: createProcessProvider(),
    asset_form: createAssetProvider(),
  }
  providers.published_forms = createPublishedFormsProvider(providers)
  return providers
}

function createEmployeeProvider(): FormPickerPagedListProvider {
  const employees = localEmployees()
  const departments = [
    { id: 'dept-product', name: '产品中心' },
    { id: 'dept-rd', name: '研发中心' },
    { id: 'dept-finance', name: '财务中心' },
  ]
  return {
    shape: 'PAGED_LIST',
    title: '选择员工',
    searchPlaceholder: '搜索工号或姓名',
    pageSize: 5,
    rowKey: 'id',
    labelKey: 'name',
    columns: [
      { code: 'empNo', label: '工号', width: 120 },
      { code: 'name', label: '姓名', minWidth: 140 },
      { code: 'dept', label: '部门', minWidth: 180 },
    ],
    leftTree: {
      title: '部门',
      width: 160,
      rowKey: 'id',
      labelKey: 'name',
      data: departments,
    },
    async search(query: FormPickerPagedQuery) {
      await nextTick()
      const filtered = filterEmployees(employees, query)
      const offset = Math.max(0, query.pageNo - 1) * query.pageSize
      return {
        items: filtered.slice(offset, offset + query.pageSize),
        totalCount: filtered.length,
      }
    },
  }
}

function createOfficeSupplyProvider(): FormPickerListProvider {
  return {
    shape: 'LIST',
    title: '选择办公用品',
    searchPlaceholder: '搜索用品名称',
    rowKey: 'id',
    labelKey: 'name',
    columns: [
      { code: 'sku', label: '编码', width: 120 },
      { code: 'name', label: '名称', minWidth: 160 },
      { code: 'category', label: '分类', minWidth: 120 },
    ],
    leftTree: {
      title: '分类',
      width: 140,
      rowKey: 'id',
      labelKey: 'name',
      filterKey: 'categoryId',
      data: [
        { id: 'stationery', name: '文具' },
        { id: 'device', name: '设备' },
      ],
    },
    data: [
      { id: 's1', sku: 'S001', name: '中性笔', categoryId: 'stationery', category: '文具' },
      { id: 's2', sku: 'S002', name: '笔记本', categoryId: 'stationery', category: '文具' },
      { id: 's3', sku: 'S003', name: '订书机', categoryId: 'stationery', category: '文具' },
      { id: 'd1', sku: 'D001', name: '显示器', categoryId: 'device', category: '设备' },
      { id: 'd2', sku: 'D002', name: '键盘', categoryId: 'device', category: '设备' },
    ],
  }
}

function createExpenseItemProvider(): FormPickerTreeProvider {
  return {
    shape: 'TREE',
    title: '选择费用科目',
    tree: { parentKey: 'parentId', leafOnly: true, defaultExpandAll: true },
    rowKey: 'code',
    labelKey: 'name',
    columns: [
      { code: 'name', label: '科目名称', minWidth: 200, treeColumn: true },
      { code: 'code', label: '科目编码', width: 140 },
      { code: 'amount', label: '参考金额', width: 120, align: 'right' },
    ],
    data: [
      { code: 'C-OFFICE', name: '办公用品', parentId: '', amount: 0 },
      { code: 'O001', name: '订书机', parentId: 'C-OFFICE', amount: 28.5 },
      { code: 'O002', name: '打印纸', parentId: 'C-OFFICE', amount: 46 },
      { code: 'C-TRAVEL', name: '差旅', parentId: '', amount: 0 },
      { code: 'O003', name: '上海出差', parentId: 'C-TRAVEL', amount: 1280 },
    ],
  }
}

function createDirectoryProvider(
  title: string,
  data: readonly LocalRecord[],
): FormPickerListProvider {
  return {
    shape: 'LIST',
    title,
    rowKey: 'id',
    labelKey: 'label',
    searchPlaceholder: '搜索名称或说明',
    columns: [
      { code: 'label', label: '名称', minWidth: 160 },
      { code: 'description', label: '说明', minWidth: 220 },
    ],
    data,
  }
}

function createVendorProvider(): FormPickerListProvider {
  return {
    shape: 'LIST',
    title: '供应商档案',
    rowKey: 'id',
    labelKey: 'name',
    columns: [
      { code: 'vendorNo', label: '编号', width: 120 },
      { code: 'name', label: '名称', minWidth: 180 },
      { code: 'city', label: '城市', width: 120 },
    ],
    data: [
      { id: 'vendor-1', vendorNo: 'V001', name: '华东供应链', city: '上海' },
      { id: 'vendor-2', vendorNo: 'V002', name: '华南物流', city: '广州' },
    ],
  }
}

function createAssetProvider(): FormPickerListProvider {
  return {
    shape: 'LIST',
    title: '资产台账',
    rowKey: 'id',
    labelKey: 'name',
    columns: [
      { code: 'assetNo', label: '资产编号', width: 140 },
      { code: 'name', label: '资产名称', minWidth: 180 },
      { code: 'owner', label: '保管人', width: 120 },
    ],
    data: [
      { id: 'asset-1', assetNo: 'A001', name: '会议室投影仪', owner: '周宁' },
      { id: 'asset-2', assetNo: 'A002', name: '开发工作站', owner: '陈睿' },
    ],
  }
}

function createMaterialProvider(): FormPickerTreeProvider {
  return {
    shape: 'TREE',
    title: '选择仓库物料',
    searchPlaceholder: '搜索物料名称或编码',
    tree: { parentKey: 'parentId', leafOnly: true, defaultExpandAll: true },
    rowKey: 'code',
    labelKey: 'name',
    columns: [
      { code: 'name', label: '物料名称', minWidth: 200, treeColumn: true },
      { code: 'code', label: '编码', width: 140 },
      { code: 'warehouse', label: '仓库', width: 100 },
    ],
    leftTree: {
      title: '仓库',
      width: 140,
      rowKey: 'id',
      labelKey: 'name',
      filterKey: 'warehouseId',
      data: [
        { id: 'wh-a', name: 'A仓' },
        { id: 'wh-b', name: 'B仓' },
      ],
    },
    data: [
      { code: 'C-RAW', name: '原材料', parentId: '', warehouse: '', warehouseId: '' },
      { code: 'M-STEEL', name: '钢材', parentId: 'C-RAW', warehouse: 'A仓', warehouseId: 'wh-a' },
      { code: 'M-ALU', name: '铝材', parentId: 'C-RAW', warehouse: 'B仓', warehouseId: 'wh-b' },
      { code: 'C-FIN', name: '成品', parentId: '', warehouse: '', warehouseId: '' },
      { code: 'M-MON', name: '显示器', parentId: 'C-FIN', warehouse: 'A仓', warehouseId: 'wh-a' },
      { code: 'M-KB', name: '键盘', parentId: 'C-FIN', warehouse: 'B仓', warehouseId: 'wh-b' },
    ],
  }
}

function createOrgNodeProvider(): FormPickerTreeProvider {
  const nodes = localOrgNodes()
  return {
    shape: 'TREE',
    title: '选择组织节点',
    searchPlaceholder: '搜索组织名称',
    tree: { lazy: true, leafOnly: true },
    rowKey: 'id',
    labelKey: 'name',
    columns: [
      { code: 'name', label: '名称', minWidth: 200, treeColumn: true },
      { code: 'id', label: '编码', width: 160 },
    ],
    async search(query: FormPickerTreeQuery) {
      await nextTick()
      const parentId = query.parentId ?? ''
      const keyword = query.keyword.toLowerCase()
      return {
        items: nodes
          .filter((item) => (item.parentId || '') === parentId)
          .filter((item) =>
            keyword ? `${item.id} ${item.name}`.toLowerCase().includes(keyword) : true,
          ),
      }
    },
  }
}

function createProcessProvider(): FormPickerPagedListProvider {
  return {
    shape: 'PAGED_LIST',
    title: '采购申请流程',
    searchPlaceholder: '搜索单号或标题',
    pageSize: 5,
    rowKey: 'id',
    labelKey: 'title',
    columns: [
      { code: 'instanceNo', label: '单号', width: 180 },
      { code: 'title', label: '标题', minWidth: 220 },
      { code: 'status', label: '状态', width: 110 },
    ],
    data: localPurchaseProcesses(),
  }
}

function createPublishedFormsProvider(
  providers: FormPickerProviderMap,
): FormPickerReferenceProvider {
  return {
    shape: 'REFERENCE',
    title: '引用已发布表单记录',
    definitions: {
      title: '选择已发布表单',
      searchPlaceholder: '搜索已发布表单',
      data: [
        { code: 'vendor_form', name: '供应商档案', description: '不分页列表', revision: 3 },
        { code: 'asset_form', name: '资产台账', description: '不分页列表', revision: 1 },
        { code: 'purchase_process', name: '采购申请流程', description: '分页列表', revision: 1 },
        { code: 'expense_items', name: '费用科目', description: '树形', revision: 1 },
        { code: 'materials', name: '仓库物料', description: '树形 + 左树', revision: 1 },
      ],
    },
    resolveRecords(definition) {
      const next = providers[definition.code]
      if (!next || next.shape === 'REFERENCE') return createVendorProvider()
      return next
    },
  }
}

function localEmployees(): LocalEmployee[] {
  return [
    { id: 'emp-1', empNo: 'E001', name: '林晓岚', dept: '产品中心', deptId: 'dept-product' },
    { id: 'emp-2', empNo: 'E002', name: '陈睿', dept: '研发中心', deptId: 'dept-rd' },
    { id: 'emp-3', empNo: 'E003', name: '周宁', dept: '财务中心', deptId: 'dept-finance' },
    { id: 'emp-4', empNo: 'E004', name: '苏晚', dept: '产品中心', deptId: 'dept-product' },
    { id: 'emp-5', empNo: 'E005', name: '韩乔', dept: '研发中心', deptId: 'dept-rd' },
    { id: 'emp-6', empNo: 'E006', name: '许宁', dept: '研发中心', deptId: 'dept-rd' },
    { id: 'emp-7', empNo: 'E007', name: '白秋', dept: '财务中心', deptId: 'dept-finance' },
    { id: 'emp-8', empNo: 'E008', name: '顾深', dept: '产品中心', deptId: 'dept-product' },
    { id: 'emp-9', empNo: 'E009', name: '沈河', dept: '研发中心', deptId: 'dept-rd' },
    { id: 'emp-10', empNo: 'E010', name: '叶岚', dept: '财务中心', deptId: 'dept-finance' },
    { id: 'emp-11', empNo: 'E011', name: '江夏', dept: '产品中心', deptId: 'dept-product' },
    { id: 'emp-12', empNo: 'E012', name: '陆川', dept: '研发中心', deptId: 'dept-rd' },
  ]
}

function localPurchaseProcesses(): LocalRecord[] {
  const statuses = ['审批中', '已通过', '已驳回', '草稿'] as const
  return Array.from({ length: 12 }, (_, index) => {
    const serial = String(index + 1).padStart(3, '0')
    return {
      id: `inst-${index + 1}`,
      instanceNo: `P20260901${serial}`,
      title: `采购申请 #20260901${serial}`,
      status: statuses[index % statuses.length],
    }
  })
}

function localOrgNodes(): Array<{
  id: string
  name: string
  parentId: string
  hasChildren: boolean
}> {
  return [
    { id: 'org-hq', name: '总部', parentId: '', hasChildren: true },
    { id: 'org-product', name: '产品中心', parentId: 'org-hq', hasChildren: true },
    { id: 'org-rd', name: '研发中心', parentId: 'org-hq', hasChildren: true },
    { id: 'org-finance', name: '财务中心', parentId: 'org-hq', hasChildren: true },
    { id: 'org-pm1', name: '产品一组', parentId: 'org-product', hasChildren: false },
    { id: 'org-pm2', name: '产品二组', parentId: 'org-product', hasChildren: false },
    { id: 'org-fe', name: '前端组', parentId: 'org-rd', hasChildren: false },
    { id: 'org-be', name: '后端组', parentId: 'org-rd', hasChildren: false },
    { id: 'org-acc', name: '核算组', parentId: 'org-finance', hasChildren: false },
  ]
}

function localUsers(): LocalRecord[] {
  return [
    { id: 'user-1', label: '林晓岚', description: '产品中心 · 产品经理' },
    { id: 'user-2', label: '陈睿', description: '研发中心 · 前端工程师' },
    { id: 'user-3', label: '周宁', description: '财务中心 · 财务主管' },
  ]
}

function filterEmployees(employees: readonly LocalEmployee[], query: FormPickerPagedQuery) {
  const keyword = query.keyword.toLowerCase()
  return employees
    .filter((item) => !query.treeNodeId || item.deptId === query.treeNodeId)
    .filter((item) => matchesConditions(item as unknown as LocalRecord, query))
    .filter((item) =>
      keyword ? `${item.empNo} ${item.name} ${item.dept}`.toLowerCase().includes(keyword) : true,
    )
}

function matchesConditions(row: LocalRecord, query: FormPickerQueryBase): boolean {
  return query.conditions.every((condition) => {
    const cell = row[condition.column]
    if (condition.comparator === 'IS_NULL') return cell === undefined || cell === ''
    if (condition.comparator === 'IS_NOT_NULL') return cell !== undefined && cell !== ''
    if (condition.value === undefined || condition.value === null || condition.value === '')
      return true
    const actual = String(cell ?? '').toLowerCase()
    const expected = String(condition.value).toLowerCase()
    if (condition.comparator === 'EQ') return actual === expected
    if (condition.comparator === 'NE') return actual !== expected
    if (condition.comparator === 'LIKE') return actual.includes(expected)
    return true
  })
}

function nextTick(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
}
