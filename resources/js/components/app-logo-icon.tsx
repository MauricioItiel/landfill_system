import type { SVGAttributes } from 'react';

export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <div className="flex aspect-square size-30 items-center justify-center rounded-md  text-sidebar-primary-foreground">
            <img 
                src="/img/gob.png" 
                alt="Logo Gobierno" 
                className="size-20 object-contain"
            />
        </div>
    );
}
