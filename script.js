// 1. Array de productos (con categorías, descripción y demás)
const productos = [
    {
        id: 1,
        //descuento: "20%", // Descuento agregado
        nombre: "GreenLine X6",
        imagenesPorColor: {
            '#f1f1f1ff': 'imagenes/greenline-x6-gris.jpg',
            '#fff700ff': 'imagenes/greenline-x6-amarillo.jpg',
            '#000000ff': 'imagenes/greenline-x6-negro.jpg',
            '#ff0202ff': 'imagenes/greenline-x6-rojo.jpg',
            
            
        },
        coloresDisponibles: ['#f1f1f1ff', '#fff700ff', '#000000ff', '#ff0202ff'], // Colores disponibles
        precio: "S/ 3,999", 
    },
    {
        id: 2,
        //descuento: "15%",
        nombre: "GreenLine F6",
        imagenesPorColor: {
            '#f1f1f1ff': 'imagenes/greenline-f6-gris.jpg',
            '#ffffffff': 'imagenes/greenline-f6-blanco.jpg',
            '#ff0202ff': 'imagenes/greenline-f6-rojo.jpg',
            '#000000ff': 'imagenes/greenline-f6-negro.jpg',
        },
        coloresDisponibles: ['#f1f1f1ff','#ffffffff', '#ff0202ff','#000000ff'],
        precio: "S/ 3,499",
    },
    {
        id: 3,
        //descuento: "25%",
        nombre: "GreenLine Y3",
        imagenesPorColor: {
            '#ffffffff': 'imagenes/greenline-y3-blanco.jpg',
        },
        coloresDisponibles: ['#ffffffff'],
        precio: "S/ 3,599",
    },
    {
        id: 4,
        //descuento: "20%",
        nombre: "GreenLine V8",
        imagenesPorColor: {
            '#f1f1f1ff': 'imagenes/greenline-v8-gris.jpg',
            '#ffffffff': 'imagenes/greenline-v8-blanco.jpg',
            '#ff0202ff': 'imagenes/greenline-v8-rojo.jpg',
            '#000000ff': 'imagenes/greenline-v8-negro.jpg',
        },
        coloresDisponibles: ['#f1f1f1ff', '#ffffffff', '#ff0202ff', '#000000ff'],
        precio: "S/ 3,599",
    },
    {
        id: 5,
        //descuento: "20%",
        nombre: "GreenLine Y5",
        imagenesPorColor: {
            '#ffffffff': 'imagenes/greenline-y5-blanco.jpg',
            '#f1f1f1ff': 'imagenes/greenline-y5-gris.jpg',
            '#ff0202ff': 'imagenes/greenline-y5-rojo.jpg',
            '#000000ff': 'imagenes/greenline-y5-negro.jpg',

        },
        coloresDisponibles: ['#ffffffff', '#f1f1f1ff', '#ff0202ff', '#000000ff'],
        precio: "S/ 3,699",
    },
    {
        id: 6,
        //descuento: "20%",
        nombre: "GreenLine VMP S6 PRO",
        imagenesPorColor: {
            '#b7e8ffff': 'imagenes/greenline-vmp-celeste.jpg',
            '#ffffffff': 'imagenes/greenline-vmp-blanco.jpg',
            '#aee9e2ff': 'imagenes/greenline-vmp-turquesa.jpg',
            '#000000ff': 'imagenes/greenline-vmp-negro.jpg',
                        
        },
        coloresDisponibles: ['#b7e8ffff', '#ffffffff', '#aee9e2ff', '#000000ff'],
        precio: "S/ 2,299",
    },
    {
        id: 7,
        nombre: "GreenLine X3",
        imagenesPorColor: {
            '#ffffffff': 'imagenes/greenline-x3-blanco.jpg',
            '#f1f1f1ff': 'imagenes/greenline-x3-gris.jpg',
            '#ff0202ff': 'imagenes/greenline-x3-rojo.jpg',
            '#000000ff': 'imagenes/greenline-x3-negro.jpg',
        },
        coloresDisponibles: ['#ffffffff', '#f1f1f1ff', '#ff0202ff', '#000000ff'],
        precio: "S/ 3,599",
    },
    {
        id: 8,
        nombre: "GreenLine TC2-160",
        imagenesPorColor: {
            '#ff0202ff': 'imagenes/greenline-TC2-rojo.jpg',
        },
        coloresDisponibles: ['#ff0202ff'],
        precio: "S/ 6,950",
    },
    {
        id: 9,
        nombre: "GreenLine TC2-180",
         imagenesPorColor: {
            '#ff0202ff': 'imagenes/greenline-tc28-rojo.jpg',
            '#3895ffff': 'imagenes/greenline-tc28-azul.jpg',
        },
        coloresDisponibles: ['#ff0202ff','#3895ffff'],
        precio: "S/ 7,599",
    },

];

document.getElementById('logo').addEventListener('click', () => {
    location.reload();  // Recarga la página actual
});


// Cargar los productos dinámicamente
document.addEventListener('DOMContentLoaded', () => {
    const listaProductos = document.getElementById('lista-productos');
    const loading = document.getElementById('loading');  // Elemento de "loading"

    const productosPorPagina = 3;  // Número de productos por página
    let paginaActual = 1;  // Página actual
    let productosFiltrados = productos;  // Para almacenar productos después de aplicar el filtro

    // Función para mostrar los productos
    function mostrarProductos(pagina) {
        loading.style.display = 'block';  // Mostrar el mensaje de "cargando"

        const inicio = (pagina - 1) * productosPorPagina;
        const fin = pagina * productosPorPagina;

        setTimeout(() => {
            const productosPagina = productosFiltrados.slice(inicio, fin);  // Filtrar los productos para la página actual

            listaProductos.innerHTML = '';  // Limpiar productos anteriores

            productosPagina.forEach(producto => {
                const link = document.createElement('a');
                link.classList.add('producto');
                link.href = `marca.html?marca=GREENLINE&producto=${encodeURIComponent(producto.nombre)}`;


                const coloresDisponiblesHTML = producto.coloresDisponibles 
                    ? producto.coloresDisponibles.map(color => 
                        // Aquí se agrega el atributo data-color para que se use al hacer clic
                        `<span class="color-bola" style="background-color: ${color};" data-color="${color}"></span>`
                    ).join('')
                    : '';// Si no tiene colores disponibles, se mantiene vacío

                const descuentoHTML = producto.descuento 
                ? `<div class="descuento">${producto.descuento}</div>`
                : '';

                // Si el producto tiene colores disponibles, mostramos la imagen del primer color
                const primeraImagen = producto.imagenesPorColor ? producto.imagenesPorColor[producto.coloresDisponibles[0]] : producto.imagen;

                link.innerHTML = `
                ${descuentoHTML}
                <img src="${primeraImagen}" alt="${producto.nombre}" class="producto-imagen" id="producto-imagen-${producto.id}">
                <h3>${producto.nombre}</h3>
                <div class="colores">${coloresDisponiblesHTML}</div>
                <p><strong class="precio">${producto.precio}</strong></p>
                `;

                listaProductos.appendChild(link);

                // Añadir el evento de clic en cada bola de color
                const bolasDeColor = link.querySelectorAll('.color-bola');
                bolasDeColor.forEach(bola => {
                  bola.addEventListener('click', (e) => {
                      e.preventDefault(); // 🚨 evita que se dispare el link
                      e.stopPropagation(); // 🚨 evita que suba al <a>
                      const colorSeleccionado = bola.getAttribute('data-color');
                      const imagenProducto = link.querySelector('.producto-imagen');
                      imagenProducto.src = producto.imagenesPorColor[colorSeleccionado];
                 });
                });

            });

            // Mostrar botones de paginación
            mostrarPaginacion();

            // Ocultar el "loading" después de cargar los productos
            loading.style.display = 'none';
        }, 500);  // Retardo de 500ms para simular carga
    }

    // Función para mostrar la paginación
    function mostrarPaginacion() {
        const totalPaginas = Math.ceil(productosFiltrados.length / productosPorPagina);
        const paginacion = document.getElementById('paginacion');
        paginacion.innerHTML = '';  // Limpiar paginación anterior

        for (let i = 1; i <= totalPaginas; i++) {
            const boton = document.createElement('button');
            boton.textContent = i;
            boton.onclick = () => {
                paginaActual = i;
                mostrarProductos(paginaActual);
            };
            paginacion.appendChild(boton);
        }
    }

    // Mostrar productos al cargar la página
    mostrarProductos(paginaActual);
});


document.getElementById('menu-btn').addEventListener('click', function() {
    this.classList.toggle('active'); 
    const menu = document.getElementById('nav-menu');
    if (menu.style.display === "block") {
        menu.style.display = "none";
    } else {
        menu.style.display = "block";
    }
});

// Función para mostrar el submenú de marcas
document.querySelectorAll('.dropdown').forEach(dropdown => {
    dropdown.addEventListener('click', function(event) {
        event.stopPropagation();
        const subMenu = dropdown.querySelector('.dropdown-content');
        subMenu.style.display = subMenu.style.display === 'block' ? 'none' : 'block';
    });
});

// Cerrar el submenú si se hace clic fuera
document.addEventListener('click', function() {
    document.querySelectorAll('.dropdown-content').forEach(content => {
        content.style.display = 'none';
    });
});


// Variables del slider
const slider = document.querySelector('.slider');
const slides = document.querySelectorAll('.slider img');
let currentIndex = 0;

// Función para cambiar la imagen automáticamente
function changeSlide() {
    currentIndex = (currentIndex + 1) % slides.length;
    slider.style.transform = `translateX(-${currentIndex * 100}%)`;
}

// Autoplay: cambiar imagen cada 3 segundos
setInterval(changeSlide, 3000);

// Función para navegar hacia la imagen anterior
function prevSlide() {
    currentIndex = (currentIndex - 1 + slides.length) % slides.length;
    slider.style.transform = `translateX(-${currentIndex * 100}%)`;
}

// Función para navegar hacia la imagen siguiente
function nextSlide() {
    currentIndex = (currentIndex + 1) % slides.length;
    slider.style.transform = `translateX(-${currentIndex * 100}%)`;
}

// Asignar eventos de clic a las flechas
document.querySelector('.prev').addEventListener('click', prevSlide);
document.querySelector('.next').addEventListener('click', nextSlide);

let currentIndexMarcas = 0;
const marcas = document.querySelector('.marcas-carousel');
let marcaItems = document.querySelectorAll('.marca-item');
const totalMarcas = marcaItems.length;

// Duplicar el contenido del carrusel para crear el efecto infinito
const marcasDuplicadas = marcas.innerHTML;
marcas.innerHTML += marcasDuplicadas;  // Añadir la copia al final del carrusel

// Volver a obtener las marcas duplicadas
marcaItems = document.querySelectorAll('.marca-item');
const totalMarcasDuplicadas = marcaItems.length;

// Calcular el ancho de cada marca y la transición
const anchoMarca = marcaItems[0].offsetWidth;
const totalAnchoCarrusel = anchoMarca * marcaItems.length;  // Asegura que el contenedor tiene el tamaño correcto

// Asegúrate de que el carrusel tiene el ancho adecuado para el contenido duplicado
marcas.style.width = `${totalAnchoCarrusel}px`;

// Función para mover el carrusel
function moveCarousel() {
    const offset = currentIndexMarcas * anchoMarca;
    marcas.style.transition = 'transform 0.5s ease-in-out';
    marcas.style.transform = `translateX(-${offset}px)`;
}

// Mover al siguiente elemento
function nextSlideMarcas() {
    if (currentIndexMarcas < totalMarcasDuplicadas - 1) {
        currentIndexMarcas++;
    } else {
        // Cuando llegamos al final, volvemos al primer bloque sin salto
        currentIndexMarcas = 0;
        marcas.style.transition = 'none';  // Eliminar transición momentáneamente
        marcas.style.transform = `translateX(0)`;  // Volver al primer bloque
        setTimeout(() => {
            marcas.style.transition = 'transform 0.5s ease-in-out';  // Reactivar la transición
            moveCarousel();  // Continuar el desplazamiento
        }, 50);
    }
    moveCarousel();
}

// Mover al elemento anterior
function prevSlideMarcas() {
    if (currentIndexMarcas > 0) {
        currentIndexMarcas--;
    } else {
        // Volver al último bloque
        currentIndexMarcas = totalMarcasDuplicadas - 1;
    }
    moveCarousel();
}

// Asignar eventos de las flechas
document.getElementById('nextBtn').addEventListener('click', nextSlideMarcas);
document.getElementById('prevBtn').addEventListener('click', prevSlideMarcas);


setInterval(nextSlideMarcas, 2000); 

document.addEventListener('DOMContentLoaded', () => {
    // Mostrar el asistente al cargar la página
    const asistente = document.getElementById('asistente-virtual');
    setTimeout(() => {
        asistente.classList.add('mostrar'); // Añade la clase "mostrar" para que el asistente se desplace
    }, 100);

    
     // Función para cerrar el asistente
    document.getElementById('cerrar-asistente').addEventListener('click', () => {
        // Agregar la clase para mover el asistente a la derecha
        asistente.classList.remove('mostrar');
        
        // Después de la animación, ocultar el asistente completamente
        setTimeout(() => {
            asistente.style.display = 'none';
        }, 500); // El tiempo debe coincidir con la duración de la transición
    });

    // Función para redirigir al usuario a WhatsApp
    window.redirigirWhatsapp = function() {
        const mensaje = document.getElementById('mensaje').value;
        if (mensaje) {
            const url = `https://wa.me/51900805307?text=${encodeURIComponent(mensaje)}`;
            window.open(url, '_blank');
        } else {
            alert('Por favor, escribe un mensaje antes de enviar.');
        }
    };
});

// Obtener el botón de la lupa y el formulario de búsqueda
const searchButton = document.querySelector('.searchbar button');
const searchForm = document.querySelector('.searchbar');

// Agregar el evento de clic para alternar la visibilidad del campo de búsqueda
searchButton.addEventListener('click', function() {
    // Alterna la clase 'show' para mostrar/ocultar el formulario
    searchForm.classList.toggle('show');
    
    // Si el formulario está visible, enfocar el input para que el usuario pueda escribir
    if (searchForm.classList.contains('show')) {
        const inputField = searchForm.querySelector('input');
        inputField.focus();
    }
});

// Variables
let isSearchOpen = false; // Indica si la barra de búsqueda está abierta o cerrada

// Captura el evento de clic en el botón de búsqueda
searchButton.addEventListener('click', function() {
    const searchQuery = document.getElementById('search-input').value.toLowerCase().trim();

    if (!isSearchOpen) {
        // Primer clic: Abre la barra de búsqueda
        searchForm.classList.add('show');  // Muestra el campo de búsqueda
        document.getElementById('search-input').focus();  // Enfoca el campo de búsqueda
        isSearchOpen = true;  // Marca que la barra está abierta
    } else {
        // Segundo clic: Realiza la búsqueda y redirige
        if (searchQuery.length > 0) {
            // Si la búsqueda es de una marca
            const marcas = [
                'ADVANCE', 'ASYA', 'B52', 'BAJAJ', 'DAVEST', 'FENCO', 'GREENLINE', 'HONDA', 'KAMAX', 
                'NEXUS', 'RONCO', 'SUZUKI', 'YAMAHA', 'YANG-ZU', 'ZONGSHEN', 'ZONTES'
            ];

            // Buscar si la consulta es una marca
            if (marcas.includes(searchQuery.toUpperCase())) {
                window.location.href = `marca.html?marca=${searchQuery.toUpperCase()}`;
            } 
            // Buscar si la consulta es un producto
            else {
                const productoEncontrado = productos.find(producto => 
                    producto.nombre.toLowerCase().includes(searchQuery)
                );

                if (productoEncontrado) {
                    // Redirigir a la página de la marca y pasar el nombre del producto como parámetro en la URL
                    window.location.href = `marca.html?marca=GREENLINE&producto=${encodeURIComponent(productoEncontrado.nombre)}`;
                } else {
                    alert("Producto o marca no encontrado.");
                }
            }
        } else {
            alert("Por favor, ingresa un término de búsqueda.");
        }

        // Después de buscar, cierra la barra de búsqueda
        searchForm.classList.remove('show');
        isSearchOpen = false;  // Marca que la barra está cerrada
    }
});







