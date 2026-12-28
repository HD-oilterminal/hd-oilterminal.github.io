import 'pinia-plugin-persistedstate'

import { defineStore } from 'pinia'
import { ref } from 'vue'

import type { MenuLv1Item, MenuLv2Item } from '../types/core'

export interface TotalMenuContent {
  menu_lv1_list: MenuLv1Item[]
  menu_lv2_list: MenuLv2Item[]
}

export const menuSystem = defineStore(
  'menu-system',
  () => {
    const menuLv1 = ref<MenuLv1Item[]>([])
    const menuLv2 = ref<MenuLv2Item[]>([])
    const descriptions = ref<{ [key: string]: string }>({})
    const activeUpperMenuId = ref('')

    const load = async (_menus?: TotalMenuContent) => {
      menuLv1.value = _menus?.menu_lv1_list ?? []
      menuLv2.value = (_menus?.menu_lv2_list ?? []).map(m => ({
        ...m,
        access: m.inqire_yn === 'Y',
        create: m.upd_yn === 'Y',
        delete: m.delete_yn === 'Y'
      }))
    }

    const clear = () => {
      menuLv1.value = []
      menuLv2.value = []

      console.info('clear menus 😉')
    }

    const getSubMenus = (upperMenuId: string): MenuLv2Item[] => menuLv2.value.filter(m => m.upper_menu_id === upperMenuId)

    const hasAccess = (menuId: string): boolean =>
      menuLv1.value.some(m => m.menu_id === menuId) || menuLv2.value.some(m => m.menu_id === menuId)

    const getDescription = (menuId: string): string => {
      return descriptions.value[menuId]
    }

    const setDescription = (menuId: string, description: string) => {
      descriptions.value[menuId] = description
    }

    return {
      menuLv1,
      menuLv2,
      activeUpperMenuId,
      load,
      clear,
      getSubMenus,
      hasAccess,
      descriptions,
      getDescription,
      setDescription
    }
  },
  {
    persist: { pick: ['menuLv1', 'menuLv2', 'descriptions'], storage: sessionStorage }
  }
)
