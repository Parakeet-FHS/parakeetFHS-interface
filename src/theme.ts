import { createTheme } from '@mantine/core'

export const theme = createTheme({
    primaryColor: 'blue',

    fontFamily: 'Inter, system-ui, sans-serif',

    defaultRadius: 'md',

    headings: {
        fontFamily: 'Inter, system-ui, sans-serif',
        fontWeight: '700',
    },

    components: {
        Button: {
            defaultProps: {
                radius: 'md',
            },
        },

        Paper: {
            defaultProps: {
                radius: 'md',
            },
        },
    },
})